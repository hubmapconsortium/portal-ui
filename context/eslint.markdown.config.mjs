import markdown from '@eslint/markdown';

// `@eslint/markdown` lints Markdown structure (headings, links, code fence languages). It parses
// `.md` files as Markdown rather than JS, so JS rules don't apply to them.
export default markdown.configs.recommended;
