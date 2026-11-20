import sanitize from "sanitize-html";

const OPTS: sanitize.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "sub", "sup", "ul", "ol", "li", "table", "thead", "tbody", "tr", "th", "td", "img"],
  allowedAttributes: { img: ["src", "alt"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan"] },
  allowedSchemes: [],
  allowedSchemesByTag: { img: ["data"] },
  allowProtocolRelative: false,
};

/** Server-side cleanup of question/option HTML before it is stored. */
export function sanitizeHtml(html: string): string {
  return sanitize(html, OPTS);
}
