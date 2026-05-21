// SiliconFlow 图片生成 API 路由

import express from 'express';
import { verifyToken } from '../utils/authUtils';
import { successResponse, errorResponse } from '../utils/response.utils';

const router = express.Router();

const SILICONFLOW_API_URL = 'https://api.siliconflow.cn/v1/images/generations';
const DEFAULT_MODEL = 'Kwai-Kolors/Kolors';

interface ImageGenerationRequest {
  model?: string;
  prompt: string;
  negative_prompt?: string;
  image_size?: string;
  batch_size?: number;
  seed?: number;
  num_inference_steps?: number;
  guidance_scale?: number;
  cfg?: number;
  image?: string;
  image2?: string;
}

const authenticate = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = verifyToken(token);
      if (payload) {
        const typedReq = req as express.Request & { userId: string };
        typedReq.userId = payload.userId;
        next();
        return;
      }
    }
    return res.status(401).json(errorResponse('Unauthorized'));
  } catch (error) {
    return res.status(401).json(errorResponse('Invalid token'));
  }
};

router.post('/generate', authenticate, async (req, res) => {
  try {
    const apiKey = process.env.SILICONFLOW_API_KEY;
    if (!apiKey) {
      return res.status(500).json(errorResponse('SiliconFlow API key not configured'));
    }

    const body: ImageGenerationRequest = req.body;

    if (!body.prompt || body.prompt.trim().length === 0) {
      return res.status(400).json(errorResponse('Prompt is required'));
    }

    const model = body.model || DEFAULT_MODEL;

    const requestBody: Record<string, any> = {
      model,
      prompt: body.prompt
    };

    if (body.negative_prompt) {
      requestBody.negative_prompt = body.negative_prompt;
    }

    if (body.image_size) {
      requestBody.image_size = body.image_size;
    }

    if (model === 'Kwai-Kolors/Kolors') {
      if (body.batch_size) {
        requestBody.batch_size = Math.min(Math.max(body.batch_size, 1), 4);
      } else {
        requestBody.batch_size = 1;
      }
      if (body.seed !== undefined) {
        requestBody.seed = body.seed;
      }
      if (body.num_inference_steps) {
        requestBody.num_inference_steps = body.num_inference_steps;
      } else {
        requestBody.num_inference_steps = 20;
      }
      if (body.guidance_scale !== undefined) {
        requestBody.guidance_scale = body.guidance_scale;
      } else {
        requestBody.guidance_scale = 7.5;
      }
    }

    if (model.includes('Qwen')) {
      if (body.cfg !== undefined) {
        requestBody.cfg = Math.max(0.1, Math.min(body.cfg, 20));
      } else {
        requestBody.cfg = 4.0;
      }
    }

    if (body.image && model.includes('Edit')) {
      requestBody.image = body.image;
    }

    if (body.image2 && model.includes('Edit')) {
      requestBody.image2 = body.image2;
    }

    console.log(`[SiliconFlow] Generating image with model: ${model}`);

    const response = await fetch(SILICONFLOW_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[SiliconFlow] API error:', errorText);
      return res.status(response.status).json(errorResponse(`SiliconFlow API error: ${errorText}`));
    }

    const data = await response.json();

    console.log(`[SiliconFlow] Image generated successfully`);

    return res.json(successResponse({
      images: data.images || data.data?.map((img: any) => ({
        url: img.url || img.b64_json,
        seed: img.seed
      })) || [],
      timings: data.timings
    }));

  } catch (error) {
    console.error('[SiliconFlow] Generation failed:', error);
    return res.status(500).json(errorResponse('Image generation failed'));
  }
});

router.get('/models', authenticate, (req, res) => {
  const models = [
    {
      id: 'Kwai-Kolors/Kolors',
      name: 'Kolors (快手可灵)',
      type: 'to-image',
      description: '高质量文本到图像生成模型',
      capabilities: ['text-to-image', 'batch-generation'],
      recommended_sizes: ['1024x1024', '960x1280', '768x1024', '720x1440', '720x1280']
    },
    {
      id: 'Qwen/Qwen-Image',
      name: 'Qwen-Image (通义千问)',
      type: 'to-image',
      description: '阿里巴巴多模态图像生成模型',
      capabilities: ['text-to-image'],
      recommended_sizes: ['1328x1328', '1664x928', '928x1664', '1472x1140', '1140x1472', '1584x1056', '1056x1584']
    },
    {
      id: 'Qwen/Qwen-Image-Edit',
      name: 'Qwen-Image-Edit (图像编辑)',
      type: 'edit-image',
      description: '支持图像编辑和修改',
      capabilities: ['image-editing'],
      recommended_sizes: null
    }
  ];

  return res.json(successResponse(models));
});

export default router;
