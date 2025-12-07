# Provider API Setup

This application requires API keys for Runway and Luma to function. Follow these steps to configure them.

## Environment Variables

Set the following environment variables before running the application:

```bash
export RUNWAY_API_KEY="your-runway-api-key-here"
export LUMA_API_KEY="your-luma-api-key-here"
```

## Meteor Settings (Alternative)

Alternatively, you can configure API keys using Meteor settings. Create a `settings.json` file in the project root:

```json
{
  "runway": {
    "apiKey": "your-runway-api-key-here"
  },
  "luma": {
    "apiKey": "your-luma-api-key-here"
  }
}
```

Then run Meteor with:
```bash
meteor --settings settings.json
```

## Getting API Keys

### Runway
1. Sign up at [https://runwayml.com](https://runwayml.com)
2. Navigate to your account settings
3. Generate an API key from the API section

### Luma
1. Sign up at [https://lumalabs.ai](https://lumalabs.ai)
2. Navigate to your account settings
3. Generate an API key from the API section

## API Endpoints

The provider clients are configured to use:
- **Runway**: `https://api.runwayml.com/v1`
- **Luma**: `https://api.lumalabs.ai/v1`

Note: These endpoints may need to be adjusted based on the actual API documentation from Runway and Luma. The current implementation follows common REST API patterns but may require updates based on the official API specifications.

## Error Handling

If API keys are not configured, the application will throw an error when attempting to use provider services. Make sure to set up your keys before running workflows.

