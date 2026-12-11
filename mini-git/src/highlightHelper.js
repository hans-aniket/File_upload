import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import markdown from 'highlight.js/lib/languages/markdown';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import yaml from 'highlight.js/lib/languages/yaml';
import 'highlight.js/styles/github.css';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('json', json);
hljs.registerLanguage('css', css);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('yaml', yaml);

const EXT_TO_LANG = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  json: 'json',
  css: 'css',
  html: 'xml',
  htm: 'xml',
  xml: 'xml',
  svg: 'xml',
  md: 'markdown',
  markdown: 'markdown',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  sql: 'sql',
  yml: 'yaml',
  yaml: 'yaml',
};

/** Highlight full file content and return HTML + detected language. */
export function highlightCode(code, filename) {
  const text = code || '';
  const ext = (filename || '').split('.').pop().toLowerCase();
  const mapped = EXT_TO_LANG[ext];

  if (mapped) {
    return {
      html: hljs.highlight(text, { language: mapped }).value,
      language: mapped,
    };
  }

  const auto = hljs.highlightAuto(text);
  return {
    html: auto.value,
    language: auto.language || 'text',
  };
}

/**
 * Highlight full code and split safely by newline while preserving open `<span>` tags
 * across multi-line tokens (e.g., block comments or template literals).
 */
export function highlightCodeLines(code, filename) {
  const { html, language } = highlightCode(code, filename);
  const rawLines = html.split('\n');
  const openTags = [];
  const result = [];

  for (const rawLine of rawLines) {
    const prefix = openTags.join('');
    const tagRegex = /<\/?span(?:\s[^>]*)?>/g;
    let match;
    while ((match = tagRegex.exec(rawLine)) !== null) {
      if (match[0].startsWith('</')) {
        openTags.pop();
      } else {
        openTags.push(match[0]);
      }
    }
    const suffix = '</span>'.repeat(openTags.length);
    result.push(prefix + rawLine + suffix);
  }

  return { lines: result, language };
}
