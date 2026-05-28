/**
 * VectorIndex - 向量索引与语义搜索
 *
 * 提供基于向量嵌入的语义搜索功能，支持：
 * 1. 文本向量化（通过 AI API）
 * 2. 余弦相似度计算
 * 3. 语义召回搜索
 * 4. TF-IDF 降级 fallback（离线环境）
 * 5. 环境自适应存储（浏览器 LocalStorage / Node.js 内存）
 *
 * 使用场景：
 * - MemoryProvider 的语义召回
 * - 文档/内容语义搜索
 * - 相似内容推荐
 */

// ===== 类型定义 =====

/**
 * 向量索引中的单个条目
 */
export interface VectorItem {
  /** 唯一标识符 */
  id: string;
  /** 向量表示（嵌入） */
  vector: number[];
  /** 原始文本 */
  text: string;
  /** 附加元数据 */
  metadata?: Record<string, unknown>;
  /** 创建时间戳 */
  createdAt: number;
}

/**
 * 向量搜索结果
 */
export interface VectorSearchResult {
  /** 匹配的条目 ID */
  id: string;
  /** 相似度得分（0~1，越高越相似） */
  score: number;
  /** 原始文本 */
  text: string;
  /** 附加元数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 向量索引持久化数据
 */
export interface VectorIndexData {
  /** 向量条目列表 */
  items: VectorItem[];
  /** 最后更新时间 */
  lastUpdated: number;
  /** 版本号（用于迁移） */
  version: number;
}

/**
 * 嵌入 API 配置
 */
export interface EmbeddingConfig {
  /** API 提供者名称 */
  provider: 'siliconflow' | 'openai' | 'custom';
  /** 模型名称 */
  model: string;
  /** API 基础 URL */
  baseURL: string;
  /** API 密钥 */
  apiKey: string;
  /** 请求超时时间（毫秒） */
  timeout?: number;
}

/**
 * TF-IDF 索引数据
 */
interface TFIDFIndex {
  /** 文档频率表：词 -> 包含该词的文档 ID 集合 */
  docFreq: Map<string, Set<string>>;
  /** 词频表：文档 ID -> (词 -> 词频) */
  termFreq: Map<string, Map<string, number>>;
  /** 总文档数 */
  totalDocs: number;
  /** 词汇表 */
  vocabulary: Set<string>;
}

// ===== 默认配置 =====

/**
 * LocalStorage 键名常量
 */
const STORAGE_KEY = 'sop_vector_index_v1';

/**
 * 默认搜索结果数量
 */
const DEFAULT_TOP_K = 5;

/**
 * 默认向量维度（SiliconFlow BGE-M3 模型）
 */
const DEFAULT_VECTOR_DIMENSION = 1024;

/**
 * 嵌入 API 超时时间（毫秒）
 */
const EMBEDDING_TIMEOUT = 15000;

/**
 * 默认嵌入配置（使用 SiliconFlow BGE-M3 模型）
 */
const DEFAULT_EMBEDDING_CONFIG: EmbeddingConfig = {
  provider: 'siliconflow',
  model: 'BAAI/bge-m3',
  baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
  apiKey: '', // 需要从环境变量获取
  timeout: EMBEDDING_TIMEOUT
};

// ===== 工具函数 =====

// storageService helpers
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../../services/storageService';

/**
 * cosineSimilarity - 计算两个向量的余弦相似度
 *
 * 纯数学计算，不依赖外部库。
 * 公式：cos(a, b) = (a · b) / (||a|| * ||b||)
 *
 * @param a - 向量 A
 * @param b - 向量 B
 * @returns 相似度得分（-1 到 1，归一化到 0~1）
 *
 * @example
 * cosineSimilarity([1, 0, 0], [1, 0, 0]); // 1.0
 * cosineSimilarity([1, 0, 0], [0, 1, 0]); // 0.0
 * cosineSimilarity([1, 0, 0], [-1, 0, 0]); // 0.0（归一化后）
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) {
    return 0;
  }

  if (a.length !== b.length) {
    // 维度不一致（AI 向量和 TF-IDF 向量混存），返回 0 跳过
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  // 防止除零
  if (normA === 0 || normB === 0) {
    return 0;
  }

  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));

  // 归一化到 0~1 范围（余弦相似度原始范围是 -1~1）
  return (similarity + 1) / 2;
}

/**
 * tokenize - 简单中文分词
 *
 * 使用基于字符 n-gram 和常用词的模式进行粗略分词。
 * 这是一个简化版分词器，用于 TF-IDF fallback。
 *
 * @param text - 输入文本
 * @returns 词元列表
 */
function tokenize(text: string): string[] {
  // 转为小写
  const lower = text.toLowerCase();

  // 提取英文单词
  const englishWords = lower.match(/[a-z]+/g) ?? [];

  // 提取中文单字和双字组合（n-gram）
  const chineseChars: string[] = [];
  const chineseBigrams: string[] = [];

  // 移除英文和标点，只保留中文
  const chineseOnly = lower.replace(/[a-z0-9\s\p{P}]+/gu, '');

  for (let i = 0; i < chineseOnly.length; i++) {
    chineseChars.push(chineseOnly[i]);
    if (i < chineseOnly.length - 1) {
      chineseBigrams.push(chineseOnly.substring(i, i + 2));
    }
  }

  // 合并所有词元并去重
  const tokens = [...englishWords, ...chineseChars, ...chineseBigrams];
  return [...new Set(tokens)].filter(t => t.length > 0);
}

/**
 * computeTF - 计算词频（Term Frequency）
 *
 * @param tokens - 词元列表
 * @returns 词频映射表
 */
function computeTF(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  // 归一化
  const total = tokens.length || 1;
  for (const [term, count] of tf.entries()) {
    tf.set(term, count / total);
  }
  return tf;
}

/**
 * computeIDF - 计算逆文档频率（Inverse Document Frequency）
 *
 * @param docFreq - 文档频率表
 * @param totalDocs - 总文档数
 * @returns IDF 映射表
 */
function computeIDF(
  docFreq: Map<string, Set<string>>,
  totalDocs: number
): Map<string, number> {
  const idf = new Map<string, number>();
  for (const [term, docs] of docFreq.entries()) {
    // 平滑处理：log((N + 1) / (df + 1)) + 1
    idf.set(term, Math.log((totalDocs + 1) / (docs.size + 1)) + 1);
  }
  return idf;
}

/**
 * computeTFIDFVector - 计算 TF-IDF 向量
 *
 * @param tokens - 查询词元列表
 * @param idf - IDF 映射表
 * @param vocabulary - 词汇表
 * @returns TF-IDF 向量
 */
function computeTFIDFVector(
  tokens: string[],
  idf: Map<string, number>,
  vocabulary: Set<string>
): number[] {
  const tf = computeTF(tokens);
  const vector: number[] = [];

  for (const term of vocabulary) {
    const tfValue = tf.get(term) ?? 0;
    const idfValue = idf.get(term) ?? 0;
    vector.push(tfValue * idfValue);
  }

  return vector;
}

/**
 * 检测当前运行环境
 *
 * @returns 'browser' 或 'node'
 */
function detectEnvironment(): 'browser' | 'node' {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return 'browser';
  }
  return 'node';
}

/**
 * 获取嵌入 API 密钥
 *
 * 优先从环境变量获取，支持浏览器和 Node.js 环境。
 *
 * @returns API 密钥字符串
 */
function getEmbeddingApiKey(): string {
  // Vite 浏览器环境（优先）
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SILICONFLOW_API_KEY) {
    return import.meta.env.VITE_SILICONFLOW_API_KEY;
  }

  // 浏览器全局变量
  if (typeof window !== 'undefined') {
    if ((window as Record<string, unknown>).__ENV__) {
      const env = (window as Record<string, Record<string, string>>).__ENV__;
      return env.SILICONFLOW_API_KEY ?? '';
    }
  }

  // Node.js 环境
  if (typeof process !== 'undefined' && process.env) {
    return process.env.SILICONFLOW_API_KEY ?? '';
  }

  return '';
}

// ===== VectorIndex 核心类 =====

/**
 * VectorIndex - 向量索引类
 *
 * 管理文本嵌入向量，提供语义搜索能力。
 * 支持 AI API 向量化和 TF-IDF fallback 两种模式。
 *
 * @example
 * ```typescript
 * const index = new VectorIndex();
 *
 * // 添加条目
 * await index.add('doc1', '今天天气很好');
 * await index.add('doc2', '明天可能会下雨');
 *
 * // 语义搜索
 * const results = await index.search('晴天', 3);
 * console.log(results); // 返回最相似的文档
 *
 * // 更新条目
 * await index.update('doc1', '今天阳光明媚');
 *
 * // 移除条目
 * await index.remove('doc2');
 * ```
 */
export class VectorIndex {
  /** 向量条目存储（ID -> VectorItem） */
  private _items: Map<string, VectorItem> = new Map();

  /** 嵌入配置 */
  private _config: EmbeddingConfig;

  /** TF-IDF 索引（用于 fallback） */
  private _tfidfIndex: TFIDFIndex = {
    docFreq: new Map(),
    termFreq: new Map(),
    totalDocs: 0,
    vocabulary: new Set()
  };

  /** 是否使用 TF-IDF fallback 模式 */
  private _useFallback = false;

  /** 存储适配器 */
  private _storageAdapter: StorageAdapter;

  /** 缓存的 IDF 向量（避免重复计算） */
  private _idfCache: Map<string, number> | null = null;

  /**
   * 构造函数
   *
   * @param config - 嵌入 API 配置，如果不提供则使用默认配置
   */
  constructor(config?: Partial<EmbeddingConfig>) {
    this._config = {
      ...DEFAULT_EMBEDDING_CONFIG,
      ...config,
      apiKey: config?.apiKey ?? getEmbeddingApiKey()
    };

    this._storageAdapter = detectEnvironment() === 'browser'
      ? new LocalStorageAdapter()
      : new InMemoryStorageAdapter();
  }

  // ===== 公共 API =====

  /**
   * add - 添加向量条目
   *
   * 将文本转换为向量并存储到索引中。
   * 如果 API 调用失败，自动降级到 TF-IDF fallback 模式。
   *
   * @param id - 唯一标识符
   * @param text - 要索引的文本
   * @param metadata - 可选的元数据
   * @throws Error 如果 ID 已存在或向量化失败
   *
   * @example
   * await index.add('memo-001', '今天完成了项目评审');
   * await index.add('memo-002', '明天需要提交报告', { category: 'work' });
   */
  async add(
    id: string,
    text: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    if (this._items.has(id)) {
      throw new Error(`向量条目已存在: ${id}`);
    }

    const vector = await this._embed(text);
    const item: VectorItem = {
      id,
      vector,
      text,
      metadata,
      createdAt: Date.now()
    };

    this._items.set(id, item);
    this._updateTFIDFIndex(id, text);
  }

  /**
   * search - 语义搜索
   *
   * 将查询文本转换为向量，计算与所有存储向量的余弦相似度，
   * 返回 topK 个最相似的结果。
   *
   * 如果 AI API 不可用，自动使用 TF-IDF fallback。
   *
   * @param query - 查询文本
   * @param topK - 返回结果数量，默认 5
   * @returns 按相似度降序排列的搜索结果
   *
   * @example
   * const results = await index.search('项目进度', 3);
   * // 返回：[{ id: 'memo-001', score: 0.85, text: '...' }]
   */
  async search(query: string, topK = DEFAULT_TOP_K): Promise<VectorSearchResult[]> {
    if (this._items.size === 0) {
      return [];
    }

    try {
      if (this._useFallback) {
        return this._searchWithTFIDF(query, topK);
      }

      // 使用 AI API 向量化查询
      const queryVector = await this._embed(query);
      return this._searchWithVector(queryVector, topK);
    } catch (error) {
      console.warn('[VectorIndex] AI 向量化失败，降级到 TF-IDF 模式:', error);
      this._useFallback = true;
      return this._searchWithTFIDF(query, topK);
    }
  }

  /**
   * remove - 从索引中移除指定向量
   *
   * @param id - 要移除的条目 ID
   * @throws Error 如果条目不存在
   */
  async remove(id: string): Promise<void> {
    if (!this._items.has(id)) {
      throw new Error(`向量条目不存在: ${id}`);
    }

    const item = this._items.get(id)!;
    this._items.delete(id);
    this._removeFromTFIDFIndex(id, item.text);
  }

  /**
   * update - 更新指定向量
   *
   * 先移除旧向量，再添加新向量。
   *
   * @param id - 要更新的条目 ID
   * @param text - 新的文本内容
   * @throws Error 如果条目不存在
   */
  async update(id: string, text: string): Promise<void> {
    if (!this._items.has(id)) {
      throw new Error(`向量条目不存在: ${id}`);
    }

    const metadata = this._items.get(id)!.metadata;
    await this.remove(id);
    await this.add(id, text, metadata);
  }

  /**
   * getSize - 返回索引中的向量数量
   *
   * @returns 索引大小
   */
  getSize(): number {
    return this._items.size;
  }

  /**
   * get - 获取指定条目
   *
   * @param id - 条目 ID
   * @returns 向量条目，不存在则返回 undefined
   */
  get(id: string): VectorItem | undefined {
    return this._items.get(id);
  }

  /**
   * getAll - 获取所有条目
   *
   * @returns 所有向量条目数组
   */
  getAll(): VectorItem[] {
    return Array.from(this._items.values());
  }

  /**
   * clear - 清空索引
   */
  clear(): void {
    this._items.clear();
    this._tfidfIndex = {
      docFreq: new Map(),
      termFreq: new Map(),
      totalDocs: 0,
      vocabulary: new Set()
    };
    this._idfCache = null;
  }

  /**
   * exportData - 导出索引数据
   *
   * 用于持久化或迁移。
   *
   * @returns JSON 格式的索引数据
   */
  exportData(): string {
    const data: VectorIndexData = {
      items: Array.from(this._items.values()),
      lastUpdated: Date.now(),
      version: 1
    };
    return JSON.stringify(data);
  }

  /**
   * importData - 导入索引数据
   *
   * 从 JSON 字符串恢复索引状态。
   *
   * @param jsonString - JSON 格式的索引数据
   * @throws Error 如果数据格式无效
   */
  importData(jsonString: string): void {
    try {
      const data = JSON.parse(jsonString) as VectorIndexData;
      this.clear();

      for (const item of data.items) {
        this._items.set(item.id, item);
        this._updateTFIDFIndex(item.id, item.text);
      }

      this._idfCache = null; // 清除 IDF 缓存
    } catch (error) {
      console.error('[VectorIndex] 导入数据失败:', error);
      throw new Error('无效的向量索引数据格式');
    }
  }

  /**
   * save - 保存索引到持久化存储
   *
   * 浏览器环境保存到 LocalStorage，Node.js 环境保存到内存。
   */
  async save(): Promise<void> {
    try {
      const data = this.exportData();
      await this._storageAdapter.set(STORAGE_KEY, data);
    } catch (error) {
      console.error('[VectorIndex] 保存索引失败:', error);
    }
  }

  /**
   * load - 从持久化存储加载索引
   *
   * @returns 是否成功加载
   */
  async load(): Promise<boolean> {
    try {
      const data = await this._storageAdapter.get(STORAGE_KEY);
      if (data) {
        this.importData(data);
        return true;
      }
      return false;
    } catch (error) {
      console.error('[VectorIndex] 加载索引失败:', error);
      return false;
    }
  }

  /**
   * isFallbackMode - 检查是否处于 TF-IDF fallback 模式
   *
   * @returns true 表示使用 TF-IDF fallback
   */
  isFallbackMode(): boolean {
    return this._useFallback;
  }

  /**
   * resetFallback - 重置 fallback 状态
   *
   * 当 API 恢复后调用，重新尝试使用 AI API。
   */
  resetFallback(): void {
    this._useFallback = false;
  }

  // ===== 内部实现 =====

  /**
   * _embed - 将文本转换为向量
   *
   * 调用 AI API 获取文本嵌入向量。
   * 如果 API 调用失败，返回零向量并标记 fallback 模式。
   *
   * @param text - 输入文本
   * @returns 嵌入向量
   */
  private async _embed(text: string): Promise<number[]> {
    // 如果处于 fallback 模式，返回 TF-IDF 向量
    if (this._useFallback) {
      return this._computeTFIDFVectorForSearch(text);
    }

    const apiKey = this._config.apiKey;
    if (!apiKey) {
      console.warn('[VectorIndex] 未配置 API 密钥，使用 TF-IDF fallback');
      this._useFallback = true;
      return this._computeTFIDFVectorForSearch(text);
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        this._config.timeout ?? EMBEDDING_TIMEOUT
      );

      const response = await fetch(
        `${this._config.baseURL}/embeddings`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: this._config.model,
            input: text,
            encoding_format: 'float'
          }),
          signal: controller.signal
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(
          `嵌入 API 请求失败: ${response.status} ${response.statusText}`
        );
      }

      const data = await response.json();

      // 解析响应格式（兼容 OpenAI 格式）
      if (data.data && data.data.length > 0) {
        return data.data[0].embedding;
      }

      throw new Error('嵌入 API 响应格式异常');
    } catch (error) {
      console.warn('[VectorIndex] 嵌入 API 调用失败:', error);
      this._useFallback = true;
      return this._computeTFIDFVectorForSearch(text);
    }
  }

  /**
   * _searchWithVector - 使用向量搜索
   *
   * @param queryVector - 查询向量
   * @param topK - 返回结果数量
   * @returns 搜索结果
   */
  private _searchWithVector(
    queryVector: number[],
    topK: number
  ): VectorSearchResult[] {
    const results: VectorSearchResult[] = [];

    for (const item of this._items.values()) {
      const score = cosineSimilarity(queryVector, item.vector);
      results.push({
        id: item.id,
        score,
        text: item.text,
        metadata: item.metadata
      });
    }

    // 按相似度降序排序，返回 topK
    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  /**
   * _searchWithTFIDF - 使用 TF-IDF fallback 搜索
   *
   * @param query - 查询文本
   * @param topK - 返回结果数量
   * @returns 搜索结果
   */
  private _searchWithTFIDF(
    query: string,
    topK: number
  ): VectorSearchResult[] {
    if (this._tfidfIndex.totalDocs === 0) {
      return [];
    }

    const queryTokens = tokenize(query);
    const idf = this._getIDF();
    const queryVector = computeTFIDFVector(
      queryTokens,
      idf,
      this._tfidfIndex.vocabulary
    );

    return this._searchWithVector(queryVector, topK);
  }

  /**
   * _computeTFIDFVectorForSearch - 为搜索计算 TF-IDF 向量
   *
   * 确保查询向量与索引向量维度一致。
   *
   * @param text - 查询文本
   * @returns TF-IDF 向量
   */
  private _computeTFIDFVectorForSearch(text: string): number[] {
    const tokens = tokenize(text);
    const idf = this._getIDF();
    return computeTFIDFVector(tokens, idf, this._tfidfIndex.vocabulary);
  }

  /**
   * _getIDF - 获取或计算 IDF 向量
   *
   * 使用缓存避免重复计算。
   *
   * @returns IDF 映射表
   */
  private _getIDF(): Map<string, number> {
    if (this._idfCache) {
      return this._idfCache;
    }

    this._idfCache = computeIDF(
      this._tfidfIndex.docFreq,
      this._tfidfIndex.totalDocs
    );
    return this._idfCache;
  }

  /**
   * _updateTFIDFIndex - 更新 TF-IDF 索引
   *
   * @param id - 文档 ID
   * @param text - 文档文本
   */
  private _updateTFIDFIndex(id: string, text: string): void {
    const tokens = tokenize(text);
    const tf = computeTF(tokens);

    // 更新词频表
    this._tfidfIndex.termFreq.set(id, tf);

    // 更新文档频率表和词汇表
    for (const token of tokens) {
      this._tfidfIndex.vocabulary.add(token);
      if (!this._tfidfIndex.docFreq.has(token)) {
        this._tfidfIndex.docFreq.set(token, new Set());
      }
      this._tfidfIndex.docFreq.get(token)!.add(id);
    }

    this._tfidfIndex.totalDocs = this._items.size;

    // 清除 IDF 缓存
    this._idfCache = null;
  }

  /**
   * _removeFromTFIDFIndex - 从 TF-IDF 索引中移除
   *
   * @param id - 文档 ID
   * @param text - 文档文本
   */
  private _removeFromTFIDFIndex(id: string, text: string): void {
    const tokens = tokenize(text);

    // 移除词频表
    this._tfidfIndex.termFreq.delete(id);

    // 更新文档频率表
    for (const token of tokens) {
      const docs = this._tfidfIndex.docFreq.get(token);
      if (docs) {
        docs.delete(id);
        // 如果没有任何文档包含该词，移除
        if (docs.size === 0) {
          this._tfidfIndex.docFreq.delete(token);
          this._tfidfIndex.vocabulary.delete(token);
        }
      }
    }

    this._tfidfIndex.totalDocs = this._items.size;

    // 清除 IDF 缓存
    this._idfCache = null;
  }
}

// ===== 存储适配器 =====

/**
 * StorageAdapter - 存储适配器接口
 *
 * 为不同环境提供统一的存储接口。
 */
interface StorageAdapter {
  /**
   * 获取存储值
   *
   * @param key - 键名
   * @returns 存储值，不存在则返回 null
   */
  get(key: string): Promise<string | null>;

  /**
   * 设置存储值
   *
   * @param key - 键名
   * @param value - 存储值
   */
  set(key: string, value: string): Promise<void>;

  /**
   * 移除存储值
   *
   * @param key - 键名
   */
  remove(key: string): Promise<void>;
}

/**
 * LocalStorageAdapter - 浏览器 LocalStorage 适配器
 *
 * 使用 getLocalStorageItem / setLocalStorageItem 以获得用户隔离和 API 同步。
 * 适配器接口要求 string 输入/输出，内部做 JSON.parse/stringify 转换。
 */
class LocalStorageAdapter implements StorageAdapter {
  async get(key: string): Promise<string | null> {
    try {
      const data = getLocalStorageItem<any>(key, null);
      if (data === null) return null;
      // 将存储的对象转回 JSON 字符串，供 VectorIndex.importData 使用
      return JSON.stringify(data);
    } catch (error) {
      console.error('[LocalStorageAdapter] 读取失败:', error);
      return null;
    }
  }

  async set(key: string, value: string): Promise<void> {
    try {
      // value 是 VectorIndex.exportData() 生成的 JSON 字符串，解析为对象后存储
      const parsed = JSON.parse(value);
      setLocalStorageItem(key, parsed);
    } catch (error) {
      console.error('[LocalStorageAdapter] 写入失败:', error);
      if (
        error instanceof DOMException &&
        error.name === 'QuotaExceededError'
      ) {
        console.warn('[LocalStorageAdapter] LocalStorage 配额已满');
      }
    }
  }

  async remove(key: string): Promise<void> {
    try {
      removeLocalStorageItem(key);
    } catch (error) {
      console.error('[LocalStorageAdapter] 删除失败:', error);
    }
  }
}

/**
 * InMemoryStorageAdapter - Node.js 内存存储适配器
 *
 * 在 Node.js 环境中使用内存 Map 作为存储后端。
 */
class InMemoryStorageAdapter implements StorageAdapter {
  private _store: Map<string, string> = new Map();

  async get(key: string): Promise<string | null> {
    return this._store.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this._store.set(key, value);
  }

  async remove(key: string): Promise<void> {
    this._store.delete(key);
  }
}

// ===== BuiltinMemoryProvider 集成辅助函数 =====

/**
 * buildMemoryVectorIndex - 从 BuiltinMemoryData 构建向量索引
 *
 * 将内置记忆数据（用户偏好、环境配置、习惯记忆）转换为可搜索的向量索引。
 *
 * @param memoryData - 内置记忆数据
 * @param vectorIndex - 向量索引实例
 */
export async function buildMemoryVectorIndex(
  memoryData: {
    userPreferences?: Record<string, any>;
    environmentConfig?: Record<string, any>;
    habitMemory?: Record<string, any>;
  },
  vectorIndex: VectorIndex
): Promise<void> {
  // 用户偏好向量化
  if (memoryData.userPreferences && Object.keys(memoryData.userPreferences).length > 0) {
    for (const [key, value] of Object.entries(memoryData.userPreferences)) {
      if (typeof value === 'string' && value) {
        const text = `用户偏好 ${key}: ${value}`;
        await vectorIndex.add(`pref_${key}`, text, { category: 'userPreference', key });
      }
    }
  }

  // 环境配置向量化
  if (memoryData.environmentConfig && Object.keys(memoryData.environmentConfig).length > 0) {
    for (const [key, value] of Object.entries(memoryData.environmentConfig)) {
      if (typeof value === 'string' && value) {
        const text = `环境配置 ${key}: ${value}`;
        await vectorIndex.add(`env_${key}`, text, { category: 'environmentConfig', key });
      } else if (Array.isArray(value) && value.length > 0) {
        const text = `环境配置 ${key}: ${value.join(', ')}`;
        await vectorIndex.add(`env_${key}`, text, { category: 'environmentConfig', key });
      }
    }
  }

  // 习惯记忆向量化
  if (memoryData.habitMemory && Object.keys(memoryData.habitMemory).length > 0) {
    for (const [key, value] of Object.entries(memoryData.habitMemory)) {
      if (typeof value === 'string' && value) {
        const text = `习惯记忆 ${key}: ${value}`;
        await vectorIndex.add(`habit_${key}`, text, { category: 'habitMemory', key });
      } else if (typeof value === 'object' && value !== null) {
        const text = `习惯记忆 ${key}: ${JSON.stringify(value)}`;
        await vectorIndex.add(`habit_${key}`, text, { category: 'habitMemory', key });
      }
    }
  }
}

/**
 * createSemanticPrefetcher - 创建语义预取器
 *
 * 返回一个函数，使用向量索引进行语义召回。
 *
 * @param vectorIndex - 向量索引实例
 * @param topK - 返回结果数量
 * @returns 预取函数
 *
 * @example
 * ```typescript
 * const vectorIndex = new VectorIndex();
 * await buildMemoryVectorIndex(memoryData, vectorIndex);
 *
 * const prefetch = createSemanticPrefetcher(vectorIndex, 3);
 * const context = await prefetch('我的工作时间是什么时候？');
 * ```
 */
export function createSemanticPrefetcher(
  vectorIndex: VectorIndex,
  topK = 3
): (query: string) => Promise<string> {
  return async (query: string): Promise<string> => {
    if (vectorIndex.getSize() === 0) {
      return '';
    }

    try {
      const results = await vectorIndex.search(query, topK);

      if (results.length === 0) {
        return '';
      }

      // 格式化搜索结果为可读文本
      const parts: string[] = [];
      for (const result of results) {
        parts.push(`- [相似度: ${(result.score * 100).toFixed(1)}%] ${result.text}`);
      }

      return `## 语义召回结果\n${parts.join('\n')}`;
    } catch (error) {
      console.error('[VectorIndex] 语义预取失败:', error);
      return '';
    }
  };
}
