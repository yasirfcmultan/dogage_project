"use client";

import { mergeAttributes, Node } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import Youtube from "@tiptap/extension-youtube";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";

const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  parseHTML: () => [{ tag: "aside.callout" }],
  renderHTML: ({ HTMLAttributes }) => ["aside", mergeAttributes({ class: "callout" }, HTMLAttributes), 0],
});

const FaqBlock = Node.create({
  name: "faqBlock",
  group: "block",
  content: "block+",
  parseHTML: () => [{ tag: "div.faq-block" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes({ class: "faq-block" }, HTMLAttributes), 0],
});

const Contents = Node.create({
  name: "contents",
  group: "block",
  atom: true,
  addAttributes: () => ({ links: { default: [], rendered: false } }),
  parseHTML: () => [{
    tag: "nav.table-of-contents",
    getAttrs: (element) => ({
      links: typeof element === "string" ? [] : Array.from(element.querySelectorAll("a")).map((link) => ({ id: link.getAttribute("href"), label: link.textContent })),
    }),
  }],
  renderHTML: ({ node }) => ["nav", { class: "table-of-contents", "aria-label": "Contents" },
    ["ul", ...(node.attrs.links as { id: string; label: string }[]).map((link) => ["li", ["a", { href: link.id }, link.label]])]],
});

const HeadingIds = Node.create({
  name: "headingIds",
  addGlobalAttributes: () => [{
    types: ["heading"],
    attributes: { id: { default: null, parseHTML: (element) => element.getAttribute("id") } },
  }],
});

export function RichEditor({ initial = "", onContent }: { initial?: string; onContent?: (value: string) => void }) {
  const [html, setHtml] = useState(initial);
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false } }), Image, TableKit, Youtube.configure({ nocookie: true }), Callout, FaqBlock, Contents, HeadingIds],
    content: initial,
    immediatelyRender: false,
    editorProps: { attributes: { role: "textbox", "aria-label": "Rich-text content", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => {
      setHtml(editor.getHTML());
      onContent?.(editor.getHTML());
    },
  });
  if (!editor) return <input type="hidden" name="content" value={html} />;
  const toolbar = [
    ["Paragraph", () => editor.chain().focus().setParagraph().run()],
    ["H2", () => editor.chain().focus().toggleHeading({ level: 2 }).run()],
    ["H3", () => editor.chain().focus().toggleHeading({ level: 3 }).run()],
    ["Bold", () => editor.chain().focus().toggleBold().run()],
    ["Italic", () => editor.chain().focus().toggleItalic().run()],
    ["Bullet list", () => editor.chain().focus().toggleBulletList().run()],
    ["Numbered list", () => editor.chain().focus().toggleOrderedList().run()],
    ["Link", () => {
      const href = window.prompt("Website URL");
      if (href) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }],
    ["Image", () => {
      const src = window.prompt("Image URL from the media library or an HTTPS source");
      if (src) editor.chain().focus().setImage({ src, alt: window.prompt("Image description") || "" }).run();
    }],
    ["Table", () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
    ["Callout", () => editor.chain().focus().wrapIn("callout").run()],
    ["FAQ block", () => editor.chain().focus().wrapIn("faqBlock").run()],
    ["YouTube", () => {
      const src = window.prompt("YouTube URL");
      if (src) editor.commands.setYoutubeVideo({ src });
    }],
    ["Contents", () => {
      const links: { id: string; label: string }[] = [];
      const transaction = editor.state.tr;
      editor.state.doc.descendants((node, position) => {
        if (node.type.name !== "heading" || !node.textContent.trim()) return;
        const slug = node.textContent.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const id = `section-${links.length + 1}${slug ? `-${slug}` : ""}`;
        links.push({ id: `#${id}`, label: node.textContent });
        transaction.setNodeMarkup(position, undefined, { ...node.attrs, id });
      });
      if (links.length) {
        editor.view.dispatch(transaction);
        editor.chain().focus().insertContent({ type: "contents", attrs: { links } }).run();
      }
    }],
    ["Undo", () => editor.chain().focus().undo().run()],
  ] as const;
  return <div className="studio-editor">
    <div role="toolbar" aria-label="Text formatting">
      {toolbar.map(([label, command]) => <button type="button" key={label} onClick={command}>{label}</button>)}
    </div>
    <EditorContent editor={editor} />
    <input type="hidden" name="content" value={html} />
  </div>;
}
