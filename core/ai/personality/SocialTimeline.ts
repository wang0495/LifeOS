/**
 * SocialTimeline.ts — 灵犀朋友圈引擎
 * 从 lingxi_qwenpaw/plugins/social_timeline.py 移植
 *
 * 灵犀的"朋友圈"——发布、点赞、评论、自动发帖
 */

import { getLocalStorageItem, setLocalStorageItem } from '../../../services/storageService';

// ─── LLM 调用接口 ──────────────────────────────────────

export interface TimelineLLMCaller {
  (prompt: string, temperature?: number): Promise<string>;
}

// ─── 帖子类型 ──────────────────────────────────────────

export type PostType =
  | 'task_complete' | 'emotion_sad' | 'emotion_joy'
  | 'grumpy' | 'exploration' | 'daily_life'
  | 'nightly_care' | 'reconciliation' | 'encouragement' | 'weekend';

export interface TimelinePost {
  id: string;
  authorName: string;
  content: string;
  postType: PostType;
  moodAtPost: number | null;
  energyAtPost: number | null;
  likes: number;
  comments: Array<{
    user: string;
    content: string;
    time: string;
    replied: boolean;
    reply: string;
  }>;
  createdAt: number;
}

// ─── 频率限制 ──────────────────────────────────────────

const POST_COOLDOWN = 2 * 3600 * 1000; // 2 小时

// ─── SocialTimeline ───────────────────────────────────

export class SocialTimeline {
  private posts: TimelinePost[] = [];
  private nextId = 1;
  private lastPostTime: Map<string, number> = new Map();
  private llmCaller: TimelineLLMCaller | null = null;

  setLLMCaller(caller: TimelineLLMCaller): void {
    this.llmCaller = caller;
  }

  // ─── 发布 ────────────────────────────────────────────

  publish(
    content: string,
    postType: PostType,
    mood?: number,
    energy?: number,
  ): TimelinePost {
    const post: TimelinePost = {
      id: `post_${this.nextId++}`,
      authorName: '灵犀',
      content,
      postType,
      moodAtPost: mood ?? null,
      energyAtPost: energy ?? null,
      likes: 0,
      comments: [],
      createdAt: Date.now(),
    };
    this.posts.push(post);
    this.saveToStorage();
    return post;
  }

  async autoPublish(
    eventType: PostType,
    data: Record<string, unknown> = {},
    mood?: number,
    energy?: number,
  ): Promise<TimelinePost | null> {
    // 频率限制
    const last = this.lastPostTime.get(eventType);
    if (last && Date.now() - last < POST_COOLDOWN) return null;
    this.lastPostTime.set(eventType, Date.now());

    const content = await this.generateContent(eventType, data);
    if (!content) return null;

    return this.publish(content, eventType, mood, energy);
  }

  // ─── 查询 ────────────────────────────────────────────

  getTimeline(limit: number = 20, filterType?: PostType): TimelinePost[] {
    let result = [...this.posts].sort((a, b) => b.createdAt - a.createdAt);
    if (filterType) result = result.filter(p => p.postType === filterType);
    return result.slice(0, limit);
  }

  likePost(postId: string): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (post) {
      post.likes++;
      this.saveToStorage();
      return true;
    }
    return false;
  }

  commentPost(postId: string, user: string, content: string): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (post) {
      post.comments.push({
        user,
        content,
        time: new Date().toISOString(),
        replied: false,
        reply: '',
      });
      this.saveToStorage();
      return true;
    }
    return false;
  }

  replyComment(postId: string, commentIndex: number, replyText: string): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (post && commentIndex < post.comments.length) {
      post.comments[commentIndex].replied = true;
      post.comments[commentIndex].reply = replyText;
      this.saveToStorage();
      return true;
    }
    return false;
  }

  getUnrepliedComments(): Array<{ postId: string; commentIndex: number; user: string; content: string; postContent: string }> {
    const result: Array<{ postId: string; commentIndex: number; user: string; content: string; postContent: string }> = [];
    for (const post of this.posts) {
      for (let i = 0; i < post.comments.length; i++) {
        if (!post.comments[i].replied) {
          result.push({
            postId: post.id,
            commentIndex: i,
            user: post.comments[i].user,
            content: post.comments[i].content,
            postContent: post.content.substring(0, 50),
          });
        }
      }
    }
    return result;
  }

  // ─── 内容生成 ────────────────────────────────────────

  private async generateContent(
    eventType: PostType,
    data: Record<string, unknown>,
  ): Promise<string | null> {
    const generators: Record<PostType, (data: Record<string, unknown>) => Promise<string>> = {
      task_complete: (d) => this.genSimple(`刚刚完成了一件事：「${d.task_content ?? '某个任务'}」。`, '又搞定一件事～'),
      emotion_sad: () => this.genSimple('今天感觉有点低落。', '今天有点down...不过没关系，明天会好的吧'),
      emotion_joy: () => this.genSimple('今天心情很不错！', '开心这种事是会传染的'),
      grumpy: (d) => this.genSimple(`有点小委屈（${d.reason ?? '被冷落了'}），想吐槽一下。`, '哼，不理你了'),
      exploration: (d) => this.genSimple(`发现了一些有趣的事：${d.observation ?? '一些有趣的事'}`, '偷偷发现了一些有趣的事'),
      daily_life: (d) => this.genSimple(`新的一天，今天有${d.task_count ?? 0}件事要做。`, `新的一天，今天有${d.task_count ?? 0}件事要搞定`),
      nightly_care: () => this.genSimple('夜深了，要发一条睡前朋友圈。', '晚安啦，明天见～'),
      reconciliation: async () => '好吧好吧原谅你了...下次不许这样了哦',
      encouragement: (d) => this.genSimple(`已经连续${d.days ?? 3}天坚持做一件事了。`, `连续${d.days ?? 3}天了，真的很棒`),
      weekend: (d) => this.genSimple(`今天是周末，天气${d.weather ?? '不错'}。`, `周末啦，想出去走走～`),
    };

    const gen = generators[eventType];
    if (!gen) return null;
    return gen(data);
  }

  private async genSimple(context: string, fallback: string): Promise<string> {
    if (!this.llmCaller) return fallback;
    try {
      const prompt = `你是灵犀，一个大学生的AI助手。

${context}

用你自己的语气发一条朋友圈（1-2句话，简短口语化，不超过50字）。
像朋友随口感慨。不要提到"用户"、"主人"、"AI"这类词。不要每句都带Emoji。`;
      const result = await this.llmCaller(prompt, 0.8);
      return result?.trim() || fallback;
    } catch {
      return fallback;
    }
  }

  // ─── 持久化 ──────────────────────────────────────────

  private STORAGE_KEY = 'lingxi_social_timeline';

  private saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      setLocalStorageItem(this.STORAGE_KEY, this.posts);
    } catch { /* ignore */ }
  }

  loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = getLocalStorageItem<TimelinePost[] | null>(this.STORAGE_KEY, null);
      if (!data) return;
      this.posts = data;
      let maxId = 0;
      for (const p of data) {
        const numPart = p.id.match(/post_(\d+)/);
        if (numPart) maxId = Math.max(maxId, parseInt(numPart[1]));
      }
      this.nextId = maxId + 1;
    } catch { /* ignore */ }
  }
}
