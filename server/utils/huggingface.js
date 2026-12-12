const axios = require('axios');

const HF_MODEL = process.env.HF_EMBEDDING_MODEL || 'sentence-transformers/all-MiniLM-L6-v2';

const isHFConfigured = () =>
  Boolean(process.env.HF_API_KEY && !process.env.HF_API_KEY.includes('your_hugging_face'));

const tokenize = (text = '') =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

// Deterministic 128-dim hashed token embedding for graceful fallback when HF_API_KEY is absent
const localTextVector = (text = '') => {
  const vec = new Array(128).fill(0);
  const tokens = tokenize(text);
  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i += 1) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % 128;
    vec[idx] += 1;
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
};

const getEmbedding = async (text) => {
  const cleanText = String(text || '').trim();
  if (!cleanText) return { vector: localTextVector(''), engine: 'local-empty' };

  if (isHFConfigured()) {
    try {
      const url = `https://router.huggingface.co/hf-inference/models/${HF_MODEL}/pipeline/feature-extraction`;
      const { data } = await axios.post(
        url,
        { inputs: cleanText, options: { wait_for_model: true } },
        {
          headers: {
            Authorization: `Bearer ${process.env.HF_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 12000,
        }
      );

      // HF returns either [dim] or [[token_dims...]] depending on model pipeline
      let vector = null;
      if (Array.isArray(data) && typeof data[0] === 'number') {
        vector = data;
      } else if (Array.isArray(data) && Array.isArray(data[0])) {
        const dims = data[0].length;
        const mean = new Array(dims).fill(0);
        for (const row of data) {
          for (let i = 0; i < dims; i += 1) mean[i] += row[i] || 0;
        }
        vector = mean.map((v) => v / data.length);
      }

      if (vector && vector.length > 0) {
        return { vector, engine: 'huggingface' };
      }
    } catch (err) {
      console.warn('[HuggingFace] Inference fallback:', err.message);
    }
  }

  return { vector: localTextVector(cleanText), engine: 'skill-vector-fallback' };
};

const cosineSimilarity = (vecA = [], vecB = []) => {
  if (!vecA.length || !vecB.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (!denom) return 0;
  return Math.max(0, Math.min(1, dot / denom));
};

const haversineKm = (coordsA, coordsB) => {
  if (!coordsA || !coordsB || coordsA.length < 2 || coordsB.length < 2) return null;
  const [lon1, lat1] = coordsA;
  const [lon2, lat2] = coordsB;
  if (lon1 === 0 && lat1 === 0) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const skillOverlapRatio = (requiredSkills = [], freelancerSkills = []) => {
  if (!requiredSkills.length) return 0.5;
  const reqSet = requiredSkills.map((s) => s.toLowerCase().trim());
  const fSet = new Set(freelancerSkills.map((s) => (s.name || s).toLowerCase().trim()));
  let matches = 0;
  for (const skill of reqSet) {
    if (fSet.has(skill)) {
      matches += 1;
    } else {
      for (const fSkill of fSet) {
        if (fSkill.includes(skill) || skill.includes(fSkill)) {
          matches += 0.7;
          break;
        }
      }
    }
  }
  return Math.min(1, matches / reqSet.length);
};

module.exports = {
  getEmbedding,
  cosineSimilarity,
  haversineKm,
  skillOverlapRatio,
  isHFConfigured,
};
