import { useMemo } from 'react';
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

/** Renders syntax-highlighted code with a language detection fallback. */
export default function CodeBlock({ code, filename }) {
  const { html, language } = useMemo(() => {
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
  }, [code, filename]);

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          fontSize: '11px',
          color: 'var(--gh-text-secondary)',
          marginBottom: '6px',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }}
      >
        {language}
      </div>
      <pre
        className="hljs"
        style={{
          margin: 0,
          padding: '12px',
          borderRadius: '6px',
          border: '1px solid var(--gh-border)',
          overflowX: 'auto',
          fontSize: '13px',
          fontFamily:
            'ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace',
          lineHeight: '1.5',
          backgroundColor: '#ffffff',
        }}
      >
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
