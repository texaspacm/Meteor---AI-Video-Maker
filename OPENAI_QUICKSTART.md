# OpenAI Integration - Quick Start

## ✅ Setup Complete!

OpenAI GPT-4o has been added to your workflow system with:
- ✅ Provider client (`imports/api/providers/openai.ts`)
- ✅ 3 new node types (prompt-enhancer, text-generator, image-analyzer)
- ✅ Usage tracking & cost estimation
- ✅ Example workflow (Smart Real Estate Video)

---

## 🔑 Add Your API Key

### Option 1: Environment Variable (Recommended)
```bash
export OPENAI_API_KEY="sk-proj-..."
```

### Option 2: settings.json
```json
{
  "openai": {
    "apiKey": "sk-proj-..."
  }
}
```

Get your key: https://platform.openai.com/api-keys

---

## 🎯 What You Can Do Now

### 1. Prompt Enhancement
Automatically improve user prompts for better video results:

```typescript
{
  id: 'enhance',
  type: 'prompt-enhancer',
  inputs: {
    prompt: '$input.userPrompt',
    imageUrl: '$input.imageUrl',
    targetProvider: 'luma',
  },
}
```

### 2. Image Analysis
Analyze images and extract insights:

```typescript
{
  id: 'analyze',
  type: 'image-analyzer',
  inputs: {
    imageUrl: '$input.imageUrl',
    prompt: 'What room is this? What are the key features?',
  },
}
```

### 3. Text Generation
Generate marketing copy, descriptions, etc:

```typescript
{
  id: 'generate-copy',
  type: 'text-generator',
  inputs: {
    prompt: 'Write a compelling real estate listing for {{roomType}}',
  },
}
```

---

## 🚀 Try the Example Workflow

A new workflow is available: **🧠 Smart Real Estate Video (AI-Enhanced)**

**What it does**:
1. Analyzes your uploaded image with GPT-4o Vision
2. Enhances your prompt for optimal results
3. Generates a cinematic video with Luma

**To use**:
1. Add your OpenAI API key (see above)
2. Restart Meteor server
3. Select "🧠 Smart Real Estate Video" from workflow dropdown
4. Upload an image and run!

---

## 💰 Pricing

| Task | Model | Typical Cost |
|------|-------|--------------|
| Prompt Enhancement | gpt-4o | ~$0.002 |
| Image Analysis | gpt-4o | ~$0.003 |
| Marketing Copy | gpt-4o-mini | ~$0.0003 |

**Compare to**:
- Luma video (5s): ~$0.25
- Runway image: ~$0.02

→ GPT calls are 100x cheaper than video generation!

---

## 📚 Full Documentation

See `OPENAI_SETUP.md` for:
- Detailed configuration options
- All node types and parameters
- Multiple workflow examples
- Best practices
- Troubleshooting guide

---

## 🔧 Technical Details

### New Node Types
- `prompt-enhancer`: Text → Enhanced text (with optional image context)
- `text-generator`: Text → Generated text
- `image-analyzer`: Image + prompt → Analysis text

### Provider Config
- Provider: `openai`
- Models: `gpt-4o`, `gpt-4o-mini`, `gpt-4-turbo`, `gpt-3.5-turbo`
- All models support vision (except gpt-3.5-turbo)

### Files Modified/Created
- ✅ `imports/api/providers/openai.ts` - OpenAI client
- ✅ `imports/api/providers/index.ts` - Export OpenAI
- ✅ `imports/api/workflows/nodeRunners.ts` - 3 new runners
- ✅ `imports/api/collections/Providers.ts` - Added 'openai' type
- ✅ `imports/api/collections/Usage.ts` - Token tracking
- ✅ `imports/api/config/modelCapabilities.ts` - OpenAI models
- ✅ `imports/api/usage/pricing.ts` - OpenAI pricing
- ✅ `imports/api/workflows/definitions/smartRealEstateVideo.ts` - Example workflow
- ✅ `settings.json.example` - OpenAI key placeholder

---

## ✨ Next Steps

1. **Add your API key** using one of the methods above
2. **Restart your Meteor server**: `meteor`
3. **Test the example workflow** or create your own
4. **Read OPENAI_SETUP.md** for advanced usage

---

## 💡 Pro Tips

1. Always use prompt enhancement — it costs pennies and improves results
2. Use `gpt-4o-mini` for simple tasks (faster, cheaper)
3. Use `gpt-4o` for vision tasks and complex reasoning
4. Chain nodes: Analyze → Enhance → Generate
5. Monitor costs in the Provider Admin UI

---

**Questions?** See `OPENAI_SETUP.md` or `Workflows.md` for more details.

