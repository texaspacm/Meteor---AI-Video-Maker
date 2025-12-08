# Google Gemini Integration Setup

Google Gemini is now integrated! It's cheaper and faster than OpenAI for most tasks.

## 🔑 Get Your API Key

**1. Go to**: https://aistudio.google.com/app/apikey

**2. Click "Create API Key"**

**3. Copy your key** (starts with `AIza...`)

---

## ⚙️ Configuration

### Option 1: Environment Variable (Recommended)
```bash
export GEMINI_API_KEY="AIza..."
```

### Option 2: settings.json
```json
{
  "gemini": {
    "apiKey": "AIza..."
  }
}
```

---

## 📊 Models Available

### gemini-2.0-flash-exp (Recommended)
- **Speed**: Fastest
- **Features**: Vision + Text
- **Pricing**: FREE during preview
- **Best for**: All tasks

### gemini-1.5-flash
- **Speed**: Very fast
- **Features**: Vision + Text  
- **Pricing**: $0.075 per 1M input tokens, $0.30 per 1M output
- **Best for**: Production workloads

### gemini-1.5-pro
- **Speed**: Slower, more accurate
- **Features**: Vision + Text
- **Pricing**: $1.25 per 1M input tokens, $5.00 per 1M output
- **Best for**: Complex reasoning

---

## 🆚 Gemini vs OpenAI

| Feature | Gemini 2.0 Flash | GPT-4o |
|---------|-----------------|--------|
| Vision | ✅ | ✅ |
| Speed | ⚡⚡⚡ Faster | ⚡⚡ Fast |
| Cost | 🆓 FREE | $2.50-$10/1M |
| Quality | ⭐⭐⭐⭐ Excellent | ⭐⭐⭐⭐⭐ Best |

**Recommendation**: Use Gemini for most tasks, OpenAI for critical ones.

---

## 🎯 Node Types

### `gemini-prompt-enhancer`
Same as OpenAI's `prompt-enhancer` but uses Gemini

**Example**:
```typescript
{
  id: 'enhance',
  type: 'gemini-prompt-enhancer',
  inputs: {
    prompt: '$input.userPrompt',
    imageUrl: '$input.imageUrl',
    targetProvider: 'luma',
  },
  config: { model: 'gemini-2.0-flash-exp' },
}
```

### `gemini-text-generator`
Generate text with Gemini

**Example**:
```typescript
{
  id: 'write-copy',
  type: 'gemini-text-generator',
  inputs: {
    prompt: 'Write a real estate listing for {{roomType}}',
    systemPrompt: 'You are a professional copywriter.',
  },
  config: { model: 'gemini-1.5-flash' },
}
```

### `gemini-image-analyzer`
Analyze images with Gemini Vision

**Example**:
```typescript
{
  id: 'analyze',
  type: 'gemini-image-analyzer',
  inputs: {
    imageUrl: '$input.imageUrl',
    prompt: 'Describe this room and its features.',
  },
  config: { model: 'gemini-1.5-flash' },
}
```

---

## 💰 Cost Comparison

| Task | Gemini 2.0 Flash | Gemini 1.5 Flash | GPT-4o |
|------|-----------------|------------------|---------|
| Prompt Enhancement (200 tokens) | FREE | ~$0.0001 | ~$0.0015 |
| Image Analysis (300 tokens) | FREE | ~$0.00015 | ~$0.0023 |
| Marketing Copy (500 tokens) | FREE | ~$0.00025 | ~$0.004 |

**Gemini is 10-20x cheaper than OpenAI!**

---

## 🚀 Quick Test

1. **Add your API key** using one of the methods above
2. **Restart Meteor**: `meteor --settings settings.json`
3. **Modify the Smart Real Estate Video workflow** to use Gemini:

```typescript
// In smartRealEstateVideo.ts
{
  id: 'analyze-image',
  type: 'gemini-image-analyzer', // Changed from 'image-analyzer'
  inputs: {
    imageUrl: '$input.imageUrl',
    prompt: 'Analyze this real estate photo...',
  },
  config: { model: 'gemini-2.0-flash-exp' }, // FREE!
},
{
  id: 'enhance-prompt',
  type: 'gemini-prompt-enhancer', // Changed from 'prompt-enhancer'
  inputs: {
    prompt: '$input.userPrompt',
    imageUrl: '$input.imageUrl',
    targetProvider: 'luma',
  },
  config: { model: 'gemini-2.0-flash-exp' }, // FREE!
},
```

---

## 🎁 Free Tier Limits

- **15 requests per minute**
- **1,500 requests per day**
- **1 million requests per month**

This is more than enough for development and small-scale production!

---

## 🔧 Troubleshooting

### "GEMINI_API_KEY not configured"
**Solution**: Add API key via environment variable or settings.json

### "403 Forbidden"
**Solution**: 
- Verify your API key is correct
- Enable the Generative Language API in Google Cloud Console

### "429 Rate Limit"
**Solution**:
- Wait 60 seconds
- Use paid tier for higher limits

---

## 📚 Next Steps

1. **Get your key**: https://aistudio.google.com/app/apikey
2. **Add it to settings.json** or environment
3. **Test with the Smart Real Estate Video workflow**
4. **Create new workflows** using Gemini nodes

For more examples, see `OPENAI_SETUP.md` - the patterns are identical!

