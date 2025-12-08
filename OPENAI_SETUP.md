# OpenAI Integration Setup

This guide explains how to configure and use OpenAI GPT models in your workflows.

## Prerequisites

1. **OpenAI Account**: Sign up at [platform.openai.com](https://platform.openai.com)
2. **API Key**: Generate an API key from your OpenAI dashboard
3. **Billing**: Add payment method to OpenAI account

---

## Configuration

### Option 1: Environment Variable (Recommended)

Add to your shell profile (`.zshrc`, `.bashrc`, etc.):

```bash
export OPENAI_API_KEY="sk-proj-..."
```

Then restart your terminal or run:

```bash
source ~/.zshrc
```

### Option 2: Meteor Settings

Add to `settings.json`:

```json
{
  "openai": {
    "apiKey": "sk-proj-..."
  }
}
```

Then run Meteor with:

```bash
meteor --settings settings.json
```

### Option 3: Provider Admin UI

1. Navigate to `/admin/providers` in your app
2. Find the "OpenAI" provider
3. Enter your API key
4. Click "Save"

---

## Available Models

### GPT-4o (Recommended)
- **Best for**: Vision analysis, prompt enhancement
- **Context**: 128K tokens
- **Features**: Vision-capable, latest model
- **Pricing**: $2.50/1M input tokens, $10.00/1M output tokens

### GPT-4o-mini
- **Best for**: Fast text generation, lower cost
- **Context**: 128K tokens
- **Features**: Vision-capable, faster
- **Pricing**: $0.15/1M input tokens, $0.60/1M output tokens

### GPT-4-turbo
- **Best for**: Complex reasoning tasks
- **Context**: 128K tokens
- **Pricing**: $10.00/1M input tokens, $30.00/1M output tokens

### GPT-3.5-turbo
- **Best for**: Simple tasks, maximum speed
- **Context**: 16K tokens
- **Pricing**: $0.50/1M input tokens, $1.50/1M output tokens

---

## Node Types

### 1. `prompt-enhancer`

**Purpose**: Improve user prompts for better AI generation results

**Use Cases**:
- Enhance vague prompts with technical details
- Add cinematic camera movement descriptions
- Optimize prompts for specific providers (Runway/Luma)

**Inputs**:
- `prompt` (required): User's original prompt
- `imageUrl` (optional): Analyze image for context
- `targetProvider` (optional): 'runway' or 'luma'
- `targetModel` (optional): Model name
- `aspectRatio` (optional): Target aspect ratio

**Outputs**:
- `prompt`: Enhanced prompt text

**Config**:
```typescript
{
  model: 'gpt-4o',
  temperature: 0.8,
  maxTokens: 200,
}
```

**Example**:
```typescript
{
  id: 'enhance-prompt',
  type: 'prompt-enhancer',
  inputs: {
    prompt: '$input.userPrompt',
    imageUrl: '$input.imageUrl',
    targetProvider: 'luma',
    targetModel: 'ray-2',
    aspectRatio: '$input.aspectRatio',
  },
  config: {
    model: 'gpt-4o',
    temperature: 0.8,
  },
}
```

---

### 2. `text-generator`

**Purpose**: Generate text from prompts (text-to-text)

**Use Cases**:
- Create marketing copy
- Generate video descriptions
- Write property listings
- Format structured text

**Inputs**:
- `prompt` (required): Generation prompt
- `systemPrompt` (optional): System instructions

**Outputs**:
- `text`: Generated text

**Config**:
```typescript
{
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 500,
}
```

**Example**:
```typescript
{
  id: 'generate-description',
  type: 'text-generator',
  inputs: {
    prompt: 'Write a compelling real estate listing for a {{roomType}}',
    systemPrompt: 'You are an expert real estate copywriter.',
  },
  config: {
    model: 'gpt-4o-mini',
    maxTokens: 300,
  },
}
```

---

### 3. `image-analyzer`

**Purpose**: Analyze images with GPT-4o Vision (image-to-text)

**Use Cases**:
- Identify room types and features
- Analyze lighting and composition
- Suggest camera movements
- Detect architectural styles

**Inputs**:
- `imageUrl` (required): Image to analyze
- `prompt` (optional): Analysis question
- `systemPrompt` (optional): System instructions

**Outputs**:
- `analysis`: Analysis text
- `text`: Same as analysis (for compatibility)

**Config**:
```typescript
{
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 500,
}
```

**Example**:
```typescript
{
  id: 'analyze-room',
  type: 'image-analyzer',
  inputs: {
    imageUrl: '$input.imageUrl',
    prompt: 'What room is this? Describe key features.',
    systemPrompt: 'You are a professional interior designer.',
  },
  config: {
    model: 'gpt-4o',
    maxTokens: 200,
  },
}
```

---

## Example Workflows

### Workflow 1: Smart Prompt Enhancement

**Scenario**: User uploads image + basic prompt → AI enhances it → Generate video

```typescript
export const enhancedVideoWorkflow = {
  id: 'enhanced-video',
  meta: {
    label: 'Enhanced Video Generation',
    description: 'AI-powered prompt optimization',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'luma',
        model: 'ray-2',
      },
      fields: [
        { name: 'prompt', label: 'Prompt', type: 'textarea' },
        { name: 'aspectRatio', label: 'Aspect Ratio', type: 'select', options: ['9:16', '16:9'] },
      ],
    },
  },
  nodes: [
    {
      id: 'enhance',
      type: 'prompt-enhancer',
      inputs: {
        prompt: '$input.prompt',
        imageUrl: '$input.imageUrl',
        targetProvider: 'luma',
        aspectRatio: '$input.aspectRatio',
      },
      config: { model: 'gpt-4o', temperature: 0.8 },
    },
    {
      id: 'video',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'enhance.prompt',
        aspectRatio: '$input.aspectRatio',
      },
      config: { provider: 'luma', model: 'ray-2' },
    },
  ],
};
```

---

### Workflow 2: Analyze Then Generate

**Scenario**: AI analyzes image → Generates appropriate prompt → Creates video

```typescript
export const smartAnalysisWorkflow = {
  id: 'smart-analysis',
  meta: {
    label: 'Smart Image Analysis + Video',
    ui: {
      primaryMediaInput: { field: 'imageUrl', type: 'image' },
      fields: [],
    },
  },
  nodes: [
    {
      id: 'analyze',
      type: 'image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'Analyze this space and suggest a cinematic camera movement.',
      },
      config: { model: 'gpt-4o' },
    },
    {
      id: 'video',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'analyze.text',
      },
      config: { provider: 'luma', model: 'ray-2' },
    },
  ],
};
```

---

### Workflow 3: Generate Marketing Copy

**Scenario**: Analyze image → Generate listing description

```typescript
export const marketingCopyWorkflow = {
  id: 'marketing-copy',
  meta: {
    label: 'Marketing Copy Generator',
    ui: {
      primaryMediaInput: { field: 'imageUrl', type: 'image' },
      fields: [
        { name: 'propertyType', label: 'Property Type', type: 'text' },
      ],
    },
  },
  nodes: [
    {
      id: 'analyze',
      type: 'image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'List key features of this {{propertyType}}.',
      },
      config: { model: 'gpt-4o' },
    },
    {
      id: 'write-copy',
      type: 'text-generator',
      inputs: {
        prompt: 'Write a compelling listing: {{analysis.text}}',
        systemPrompt: 'You are a real estate copywriter.',
      },
      config: { model: 'gpt-4o-mini', maxTokens: 400 },
    },
  ],
};
```

---

## Cost Estimation

### Typical Costs

| Use Case | Model | Input Tokens | Output Tokens | Cost |
|----------|-------|--------------|---------------|------|
| Prompt Enhancement | gpt-4o | ~200 | ~100 | ~$0.0015 |
| Image Analysis | gpt-4o | ~300 | ~150 | ~$0.0023 |
| Marketing Copy | gpt-4o-mini | ~500 | ~400 | ~$0.0003 |

### Cost Comparison

- **Luma video (5s)**: ~$0.25
- **Runway image**: ~$0.02
- **OpenAI prompt enhancement**: ~$0.002 (100x cheaper than video)

**Recommendation**: Always use prompt enhancement — it's negligible cost for potentially better results.

---

## Best Practices

### 1. Temperature Settings

- **0.3-0.5**: Factual analysis, consistent results
- **0.7**: Balanced creativity (recommended default)
- **0.8-1.0**: Creative prompts, varied outputs

### 2. Token Limits

- **100-200**: Short prompts, quick analysis
- **300-500**: Standard descriptions
- **500-1000**: Detailed copy, long-form content

### 3. System Prompts

Use specific system prompts for better results:

```typescript
// Good
systemPrompt: 'You are an expert real estate videographer specializing in luxury properties.'

// Bad
systemPrompt: 'You are helpful.'
```

### 4. Chaining Nodes

Combine OpenAI nodes for powerful workflows:

1. **Analyze** (image-analyzer)
2. **Enhance** (prompt-enhancer)
3. **Generate** (image-to-video)

### 5. Error Handling

OpenAI failures are non-fatal. The workflow will:
- Log the error
- Display it in the UI
- Not charge for failed requests

---

## Troubleshooting

### "OPENAI_API_KEY not configured"

**Solution**: Add API key via one of the 3 configuration methods above.

### "Rate limit exceeded"

**Solution**: 
- Wait 60 seconds and retry
- Upgrade OpenAI plan
- Use `gpt-4o-mini` for higher limits

### "Invalid API key"

**Solution**:
- Verify key starts with `sk-proj-` or `sk-`
- Regenerate key in OpenAI dashboard
- Check for extra spaces in configuration

### "Model not found"

**Solution**:
- Use `gpt-4o`, `gpt-4o-mini`, or `gpt-4-turbo`
- Verify model access in OpenAI dashboard

### High costs

**Solution**:
- Use `gpt-4o-mini` instead of `gpt-4o`
- Reduce `maxTokens` in node config
- Lower `temperature` for more concise responses

---

## Usage Tracking

All OpenAI API calls are tracked in the Usage collection:

- **Input tokens**: Prompt + system message + image (if vision)
- **Output tokens**: Generated text
- **Estimated cost**: Based on official OpenAI pricing
- **Model**: Exact model used (e.g., `gpt-4o-2024-11-20`)

View usage in:
- **Run logs**: Per-workflow usage breakdown
- **Provider Admin**: Aggregate usage across all workflows

---

## Next Steps

1. **Add your API key** using one of the configuration methods
2. **Test the Smart Real Estate Video workflow** (comes pre-configured)
3. **Create your own workflows** using the node types above
4. **Monitor costs** in the Provider Admin UI

For more examples, see `TEMPLATE.ts` in `imports/api/workflows/definitions/`.

