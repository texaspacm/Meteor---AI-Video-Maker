# Workflow Management Guide

This guide explains how workflows are structured and how to add new ones.

## Workflow Architecture

A workflow is a directed graph that chains together AI provider calls (Runway, Luma) to accomplish a creative task.

### Workflow Structure

```typescript
{
  id: string,                    // Unique kebab-case identifier
  meta: {
    label: string,               // Display name in UI
    description: string,         // Short description
    ui: {
      primaryMediaInput?: {...}, // Single image input
      primaryMediaInputs?: [],   // Multiple image inputs (for keyframes)
      fields: []                 // User input fields (prompts, settings)
    }
  },
  nodes: []                      // Processing steps
}
```

### Node Types

| Type | Purpose | Provider | Input → Output |
|------|---------|----------|----------------|
| `prompt-builder` | Format text prompts with variables | N/A | Variables → Prompt text |
| `image-gen` | Generate image from text | Runway | Text prompt → Image |
| `image-edit` | Modify existing image | Runway | Image + prompt → Modified image |
| `image-variation` | Create variation of image | Runway | Image + prompt → New angle/view |
| `image-to-video` | Animate single image | Luma | Image + prompt → Video |
| `image-pair-to-video` | Transition between 2 images | Luma | Image1 + Image2 → Video |

### Input Resolution

Node inputs use a simple expression syntax:

- `$input.fieldName` - User input field
- `nodeId.outputKey` - Output from previous node
- `"literal"` - Literal string value

Examples:
```typescript
inputs: {
  imageUrl: '$input.imageUrl',           // User's uploaded image
  prompt: 'prompt-builder.prompt',       // Output from prompt-builder node
  aspectRatio: '$input.aspectRatio',     // User-selected aspect ratio
}
```

## Existing Workflows

### 1. Animate Real Estate Photo
**ID:** `real-estate-image-to-video`  
**Purpose:** Turn a static listing photo into a cinematic video

**Flow:**
1. User uploads 1-2 images (keyframes)
2. `prompt-builder` → Format motion prompt
3. `image-to-video` (Luma) → Generate video

**Use Case:** Real estate marketing, property tours

**File:** `imports/api/workflows/definitions/realEstateImageToVideo.ts`

---

### 2. Image → Multiple Angles
**ID:** `real-estate-image-to-multi-angle`  
**Purpose:** Generate different camera angles from a single photo

**Flow:**
1. User uploads 1-2 images
2. `prompt-builder` → Create left-angle prompt
3. `image-variation` (Runway) → Generate left view
4. `prompt-builder` → Create right-angle prompt
5. `image-variation` (Runway) → Generate right view

**Use Case:** Interior design, architectural visualization

**File:** `imports/api/workflows/definitions/imageToAngles.ts`

---

### 3. Closet Staging & Transition Video
**ID:** `closet-image-to-staged-and-video`  
**Purpose:** Empty closet → styled closet → transition video

**Flow:**
1. User uploads empty closet image
2. `prompt-builder` → Create staging instructions
3. `image-edit` (Runway) → Add clothes to closet
4. `prompt-builder` → Create transition prompt
5. `image-pair-to-video` (Luma) → Animate empty→staged

**Use Case:** Real estate staging, home organization

**File:** `imports/api/workflows/definitions/closetStageAndAnimate.ts`

---

## Adding a New Workflow

### Step 1: Create the Workflow File

Create a new file in `imports/api/workflows/definitions/yourWorkflowName.ts`

### Step 2: Define the Workflow

Use this template:

```typescript
export const yourWorkflowName = {
  id: 'your-workflow-id',  // kebab-case, unique
  meta: {
    label: 'Your Workflow Name',
    description: 'Brief description of what it does.',
    ui: {
      // Option A: Single image input
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'luma',      // or 'runway'
        model: 'ray-2',        // or 'gen4_image'
        aspectRatio: '9:16',   // default aspect
      },
      
      // Option B: Multiple image inputs (for keyframes)
      primaryMediaInputs: [
        { field: 'imageUrl', label: 'Frame 1' },
        { field: 'imageUrl2', label: 'Frame 2 (optional)' },
      ],
      
      // User input fields
      fields: [
        {
          name: 'prompt',
          label: 'Prompt',
          type: 'textarea',
          default: 'Your default prompt here.',
        },
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['9:16', '16:9', '1:1', '4:5', '21:9'],
          default: '9:16',
        },
        {
          name: 'resolution',
          label: 'Resolution',
          type: 'select',
          options: ['720p', '1080p', '4k'],
          default: '720p',
        },
        {
          name: 'duration',
          label: 'Duration (seconds)',
          type: 'number',
          default: 5,
        },
        // Add custom fields as needed
        { name: 'style', label: 'Style', type: 'text' },
      ],
    },
  },
  nodes: [
    // Node 1: Build prompt (optional but recommended)
    {
      id: 'format-prompt',
      type: 'prompt-builder',
      inputs: {
        prompt: '$input.prompt',
        style: '$input.style',
      },
      config: {
        template: 'Your template with {{style}} variables.',
      },
    },
    
    // Node 2: Generate output
    {
      id: 'generate-video',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'format-prompt.prompt',
        aspectRatio: '$input.aspectRatio',
        resolution: '$input.resolution',
        duration: '$input.duration',
      },
      config: {
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '9:16',
        resolution: '720p',
        duration: '5s',
      },
    },
  ],
};
```

### Step 3: Register the Workflow

Add your workflow to `imports/api/workflows/definitions/index.ts`:

```typescript
import { yourWorkflowName } from './yourWorkflowName';

export const workflowsById: Record<string, any> = {
  [realEstateImageToVideo.id]: realEstateImageToVideo,
  [imageToAngles.id]: imageToAngles,
  [closetStageAndAnimate.id]: closetStageAndAnimate,
  [yourWorkflowName.id]: yourWorkflowName,  // Add this line
};
```

### Step 4: Test the Workflow

1. Restart your Meteor server
2. Navigate to the app
3. Select your new workflow from the dropdown
4. Upload test images
5. Fill in fields and run
6. Check server logs for any errors

---

## Common Workflow Patterns

### Pattern 1: Simple Image → Video
**Use when:** You want to animate a single image

```typescript
nodes: [
  {
    id: 'video',
    type: 'image-to-video',
    inputs: {
      imageUrl: '$input.imageUrl',
      prompt: '$input.prompt',
    },
    config: { provider: 'luma', model: 'ray-2' },
  },
]
```

### Pattern 2: Edit Then Animate
**Use when:** You want to modify an image, then animate it

```typescript
nodes: [
  {
    id: 'edit',
    type: 'image-edit',
    inputs: {
      imageUrl: '$input.imageUrl',
      prompt: '$input.editPrompt',
    },
    config: { provider: 'runway' },
  },
  {
    id: 'animate',
    type: 'image-to-video',
    inputs: {
      imageUrl: 'edit.imageUrl',  // Use edited image
      prompt: '$input.motionPrompt',
    },
    config: { provider: 'luma', model: 'ray-2' },
  },
]
```

### Pattern 3: Keyframe Transition
**Use when:** You want to transition between 2 images

```typescript
nodes: [
  {
    id: 'transition',
    type: 'image-pair-to-video',
    inputs: {
      image1Url: '$input.imageUrl',
      image2Url: '$input.imageUrl2',
      motionPrompt: '$input.prompt',
    },
    config: { provider: 'luma', model: 'ray-2' },
  },
]
```

### Pattern 4: Multiple Variations
**Use when:** You want to generate several versions of an image

```typescript
nodes: [
  {
    id: 'variation1',
    type: 'image-variation',
    inputs: {
      imageUrl: '$input.imageUrl',
      prompt: 'angle1-prompt.prompt',
    },
    config: { provider: 'runway' },
  },
  {
    id: 'variation2',
    type: 'image-variation',
    inputs: {
      imageUrl: '$input.imageUrl',
      prompt: 'angle2-prompt.prompt',
    },
    config: { provider: 'runway' },
  },
]
```

---

## Workflow Ideas & Prompts

### Example: Product Showcase Video

**Prompt:**
> "Create a workflow that takes a product image and generates a cinematic 360° rotation video with dramatic lighting"

**Implementation:**
1. Node: `image-variation` → Generate 3 rotated views (Runway)
2. Node: `image-pair-to-video` → Transition 0°→120° (Luma)
3. Node: `image-pair-to-video` → Transition 120°→240° (Luma)
4. Node: `image-pair-to-video` → Transition 240°→360° (Luma)

---

### Example: Before/After Home Renovation

**Prompt:**
> "Upload a room photo, describe renovation style, generate staged version, then create transition video"

**Implementation:**
1. Node: `prompt-builder` → Format renovation prompt
2. Node: `image-edit` → Apply renovations (Runway)
3. Node: `prompt-builder` → Format transition prompt
4. Node: `image-pair-to-video` → Before→After video (Luma)

---

### Example: Social Media Carousel

**Prompt:**
> "Generate 3 variations of a listing photo optimized for different social platforms (Instagram, TikTok, LinkedIn)"

**Implementation:**
1. Node: `image-variation` → Instagram-optimized (1:1, bright)
2. Node: `image-variation` → TikTok-optimized (9:16, dynamic)
3. Node: `image-variation` → LinkedIn-optimized (16:9, professional)

---

## Best Practices

### Naming Conventions
- Workflow IDs: `kebab-case` (e.g., `product-to-showcase-video`)
- Node IDs: `descriptive-action` (e.g., `generate-left-angle`, `format-motion-prompt`)
- Field names: `camelCase` (e.g., `roomType`, `lightingStyle`)

### Prompt Templates
- Use `{{variable}}` syntax for dynamic values
- Keep prompts specific and actionable
- Include style/mood/camera direction keywords

### Error Handling
- Always provide default values for fields
- Use descriptive labels for UI clarity
- Test with various image sizes/formats

### Performance
- Minimize sequential nodes (use parallel when possible)
- Consider cost: Luma videos cost more than Runway images
- Set reasonable defaults for duration/resolution

---

## Troubleshooting

### Workflow Not Appearing
- Check `imports/api/workflows/definitions/index.ts` registration
- Verify workflow `id` is unique
- Restart Meteor server

### Node Execution Fails
- Check node input references (`$input.field` or `nodeId.output`)
- Verify provider API keys are configured
- Check server logs for error messages

### Wrong Inputs Passed
- Verify field names match between `ui.fields` and node `inputs`
- Check `primaryMediaInput.field` or `primaryMediaInputs[].field` names
- Ensure node outputs match expected keys (`imageUrl`, `videoUrl`, `prompt`)

### UI Not Showing Fields
- Check if field names are in exclusion list (`WorkflowRunner.tsx`)
- Verify field `type` is valid (`text`, `textarea`, `select`, `number`)
- Check field `options` array for select fields

---

## Advanced: Creating Custom Node Types

If you need functionality not covered by existing node types, you can create a custom node runner:

1. **Add the node runner** to `imports/api/workflows/nodeRunners.ts`
2. **Call the appropriate provider** (Runway or Luma)
3. **Record usage** via `context.recordUsage()`
4. **Record output** via `context.recordOutput()`
5. **Return output object** with expected keys

Example:
```typescript
'video-upscale': async (node: any, inputs: any, context: any) => {
  const { videoUrl, scaleFactor } = inputs;
  // Call upscaling API...
  const result = await upscaleVideo({ videoUrl, scaleFactor });
  
  await context.recordUsage({...});
  await context.recordOutput('video', result.url, {...});
  
  return { videoUrl: result.url };
},
```

---

## Quick Reference

### Field Types
- `text` - Single line input
- `textarea` - Multi-line input
- `select` - Dropdown with options
- `number` - Numeric input

### Provider/Model Combinations
- Luma + ray-2: Video generation (9:16, 720p default)
- Runway + gen4_image: Image generation/editing

### Aspect Ratios
- `9:16` - Vertical (TikTok, Stories)
- `16:9` - Horizontal (YouTube)
- `1:1` - Square (Instagram)
- `4:5` - Portrait (Instagram Feed)
- `21:9` - Ultrawide (Cinematic)

### Resolutions
- `720p` - Standard (cost-effective)
- `1080p` - HD (better quality)
- `4k` - Ultra HD (premium quality, higher cost)

### Duration
- 2-5s: Quick animations
- 5-8s: Standard videos
- 8-10s: Longer sequences

---

## Getting Help

- Check server logs for detailed error messages
- Review existing workflows for patterns
- Test nodes individually before chaining
- Ask: "I want to create a workflow that [does X]. What nodes should I use?"

