// Vercel serverless function for DeepSeek API
export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { message, model = 'v3', conversation = [] } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Your API keys (set these in Vercel environment variables)
    const apiKey = model === 'r1' 
      ? process.env.DEEPSEEK_R1_API_KEY 
      : process.env.DEEPSEEK_V3_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: 'API key not configured' });
    }

    // Choose the model endpoint
    const modelName = model === 'r1' 
      ? 'deepseek/deepseek-r1:nitro'
      : 'deepseek/deepseek-chat';

    // Build conversation history
    const messages = [
      {
        role: 'system',
        content: 'Du bist ein hilfreicher KI-Assistent. Antworte auf Deutsch, es sei denn, der Benutzer fragt in einer anderen Sprache.'
      },
      ...conversation,
      {
        role: 'user',
        content: message
      }
    ];

    // Call OpenRouter API
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.VERCEL_URL || 'https://cb-coral-delta.vercel.app',
        'X-Title': 'DeepSeek Chatbot'
      },
      body: JSON.stringify({
        model: modelName,
        messages: messages,
        temperature: 0.7,
        max_tokens: 4000,
        stream: false
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('OpenRouter API Error:', errorData);
      return res.status(response.status).json({ 
        error: `API Error: ${errorData.error?.message || 'Unknown error'}` 
      });
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    if (!aiResponse) {
      return res.status(500).json({ error: 'No response from AI model' });
    }

    // Return the response
    res.status(200).json({
      response: aiResponse,
      model: model,
      usage: data.usage
    });

  } catch (error) {
    console.error('Chat API Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
