/*
 * Minimal, dependency-free Markdown <-> HTML conversion for the two places
 * the product needs it: importing an uploaded .md/.txt file into an editable
 * document, and exporting a document back to .md. Pure functions, unit-tested.
 * Deliberately small: headings, bold/italic, links, bullet/numbered lists,
 * paragraphs. Everything else degrades to plain paragraph text.
 */
(function (global) {
  'use strict';

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inlineToHtml(s) {
    var out = escapeHtml(s);
    out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
    out = out.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return out;
  }

  function markdownToHtml(md) {
    var lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var listType = null; // 'ul' | 'ol' | null
    function closeList() {
      if (listType) { html.push('</' + listType + '>'); listType = null; }
    }
    lines.forEach(function (raw) {
      var line = raw.trim();
      var heading = line.match(/^(#{1,3})\s+(.*)$/);
      var bullet = line.match(/^[-*]\s+(.*)$/);
      var numbered = line.match(/^\d+[.)]\s+(.*)$/);
      if (heading) {
        closeList();
        var level = heading[1].length;
        html.push('<h' + level + '>' + inlineToHtml(heading[2]) + '</h' + level + '>');
      } else if (bullet) {
        if (listType !== 'ul') { closeList(); html.push('<ul>'); listType = 'ul'; }
        html.push('<li>' + inlineToHtml(bullet[1]) + '</li>');
      } else if (numbered) {
        if (listType !== 'ol') { closeList(); html.push('<ol>'); listType = 'ol'; }
        html.push('<li>' + inlineToHtml(numbered[1]) + '</li>');
      } else if (line === '') {
        closeList();
      } else {
        closeList();
        html.push('<p>' + inlineToHtml(line) + '</p>');
      }
    });
    closeList();
    return html.length ? html.join('') : '<p><br></p>';
  }

  function textToHtml(text) {
    var paras = String(text || '').replace(/\r\n/g, '\n').split(/\n{2,}/);
    var html = paras
      .map(function (p) { return p.trim(); })
      .filter(Boolean)
      .map(function (p) { return '<p>' + escapeHtml(p).replace(/\n/g, '<br>') + '</p>'; })
      .join('');
    return html || '<p><br></p>';
  }

  // Very small HTML -> Markdown for export. Works on the subset of HTML this
  // editor itself produces (h1-h3, p, b/strong, i/em, u, ul/ol/li, a, br).
  function htmlToMarkdown(html) {
    var s = String(html || '');
    s = s.replace(/<br\s*\/?>/gi, '\n');
    s = s.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n');
    s = s.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n');
    s = s.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n');
    s = s.replace(/<(b|strong)[^>]*>(.*?)<\/\1>/gi, '**$2**');
    s = s.replace(/<(i|em)[^>]*>(.*?)<\/\1>/gi, '*$2*');
    s = s.replace(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)');
    var counter = 0;
    s = s.replace(/<ol[^>]*>/gi, function () { counter = 0; return '\n'; });
    s = s.replace(/<\/ol>/gi, '\n');
    s = s.replace(/<ul[^>]*>|<\/ul>/gi, '\n');
    s = s.replace(/<li[^>]*>(.*?)<\/li>/gi, function (_m, inner) {
      counter += 1;
      return '- ' + inner + '\n';
    });
    s = s.replace(/<p[^>]*>(.*?)<\/p>/gi, '\n$1\n');
    s = s.replace(/<[^>]+>/g, '');
    s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
         .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    return s.replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /*
   * Allowlist sanitiser for document HTML. Document content is user input,
   * so before it is stored or rendered we keep only the tags this editor
   * produces, drop every attribute except safe http(s) link targets, and
   * remove script/style/iframe-style elements with their contents. This is
   * the XSS boundary for shared documents: a collaborator's document must
   * never be able to run code in another user's browser.
   */
  var ALLOWED_TAGS = { p: 1, br: 1, b: 1, strong: 1, i: 1, em: 1, u: 1,
    h1: 1, h2: 1, h3: 1, ul: 1, ol: 1, li: 1, a: 1, div: 1, span: 1 };
  function sanitizeHtml(html) {
    var s = String(html || '');
    s = s.replace(/<(script|style|iframe|object|embed|form|link|meta|title)[\s\S]*?<\/\1\s*>/gi, '');
    s = s.replace(/<(script|style|iframe|object|embed|form|link|meta|title)[^>]*\/?>/gi, '');
    s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\s*\/?>/g, function (match, tag, attrs) {
      var t = tag.toLowerCase();
      if (!ALLOWED_TAGS[t]) return '';
      if (match.charAt(1) === '/') return '</' + t + '>';
      if (t === 'br') return '<br>';
      if (t === 'a') {
        var href = /href\s*=\s*"([^"]*)"/i.exec(attrs || '') || /href\s*=\s*'([^']*)'/i.exec(attrs || '');
        if (href && /^https?:\/\//i.test(href[1])) {
          return '<a href="' + escapeHtml(href[1]) + '" target="_blank" rel="noopener noreferrer">';
        }
        return '<a>';
      }
      return '<' + t + '>';
    });
    return s;
  }

  var api = {
    escapeHtml: escapeHtml,
    sanitizeHtml: sanitizeHtml,
    markdownToHtml: markdownToHtml,
    textToHtml: textToHtml,
    htmlToMarkdown: htmlToMarkdown
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.AjaiaMarkdown = api;
})(typeof window !== 'undefined' ? window : globalThis);
