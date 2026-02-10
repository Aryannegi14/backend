const fetch = global.fetch || require('node-fetch');

const GROQ_API_URL = process.env.GROQ_API_URL || 'https://api.groq.ai';
const GROQ_API_KEY = process.env.GROQ_API_KEY;

if (!GROQ_API_KEY) {
  // We'll throw when used if not configured
}

async function generate(prompt, options = {}) {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY not configured');

  const url = `${GROQ_API_URL}/v1/generate`;
  const body = {
    model: options.model || 'llama-3',
    input: prompt,
    max_tokens: options.max_tokens || 256,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.2
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Groq API error ${res.status}: ${txt}`);
  }

  const data = await res.json();
  // Attempt to extract generated text
  if (data && data.output) return data.output;
  return data;
}

module.exports = { generate };
