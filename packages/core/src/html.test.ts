import { describe, expect, it } from "vitest";
import { htmlToText } from "./html.js";

describe("htmlToText", () => {
  it("extracts normalized visible text from HTML", () => {
    const text = htmlToText(`<!doctype html>
      <!-- <body><p>commentonly hidden text</p></body> -->
      <script>const ignored = "<body><p>scriptonly hidden text</p></body>";</script>
      <html>
        <body>
          <h1>SourceLine &amp; HTML</h1>
          <template><p>templateonly hidden text.</p></template>
          <svg><title>Icon</title><text>svgonly hidden text.</text></svg>
          <div hidden><p>hiddenattronly hidden text.</p></div>
          <section aria-hidden="true"><p>ariahiddenonly hidden text.</p></section>
          <aside style="display:none"><p>displaynoneonly hidden text.</p></aside>
          <div style="visibility: hidden"><p>visibilityhiddenonly hidden text.</p></div>
          <p>Visible evidence remains readable.</p>
        </body>
      </html>`);

    expect(text).toBe("SourceLine & HTML\n\nVisible evidence remains readable.");
    expect(text).not.toContain("commentonly");
    expect(text).not.toContain("scriptonly");
    expect(text).not.toContain("templateonly");
    expect(text).not.toContain("svgonly");
    expect(text).not.toContain("hiddenattronly");
    expect(text).not.toContain("ariahiddenonly");
    expect(text).not.toContain("displaynoneonly");
    expect(text).not.toContain("visibilityhiddenonly");
  });

  it("decodes each HTML entity exactly once", () => {
    expect(htmlToText("<p>&amp;lt;tag&amp;gt; &amp;#65; &amp;amp; &lt;ok&gt; &#65; &#x42;</p>")).toBe(
      "&lt;tag&gt; &#65; &amp; <ok> A B"
    );
  });

  it.each(['title="score > attributeonly"', "title='score > attributeonly'"])(
    "keeps quoted body attributes out of extracted text: %s",
    (attribute) => {
      expect(htmlToText(`<html><head><title>Reference</title></head><body ${attribute}><p>Visible evidence.</p></body></html>`))
        .toBe("Visible evidence.");
    }
  );

  it.each([
    ['<p title="score > threshold">Visible evidence.</p>', "Visible evidence."],
    ["<span title='score > threshold'>Visible evidence.</span>", "Visible evidence."],
    ['<p>First.</p><p title="score > threshold">Second.</p>', "First.\n\nSecond."],
    ['<p>First.<br title="score > threshold">Second.</p>', "First.\nSecond."]
  ])("keeps quoted greater-than signs inside tags out of extracted text: %s", (html, expected) => {
    expect(htmlToText(html)).toBe(expected);
  });

  it("keeps unsafe numeric entities printable while normalizing valid whitespace", () => {
    expect(htmlToText("<p>before&#13;after &#0; &#27; &#xD800; &#x1F600;</p>")).toBe(
      "before\nafter &#0; &#27; &#xD800; \u{1f600}"
    );
  });

  it.each(["--display:none", "--visibility:hidden", "display:none-block"])(
    "preserves visible content when a style is not a hidden declaration: %s",
    (style) => {
      expect(htmlToText(`<p style="${style}">Visible evidence.</p>`)).toBe("Visible evidence.");
    }
  );

  it.each([
    "display:none",
    "color:red; display: none !important; color:blue",
    "visibility: hidden ! important",
    "display:none /* hidden by policy */"
  ])(
    "removes content with a hidden style declaration: %s",
    (style) => {
      expect(htmlToText(`<div style="${style}">Hidden evidence.</div><p>Visible evidence.</p>`)).toBe("Visible evidence.");
    }
  );

  it("removes complete hidden subtrees with nested matching tags", () => {
    const text = htmlToText(`<body>
      <div hidden>
        <div>nestedhiddenonly text.</div>
        <p>hiddentailonly text after the nested tag.</p>
      </div>
      <p title="hidden evidence remains visible">Visible evidence remains readable.</p>
    </body>`);

    expect(text).toBe("Visible evidence remains readable.");
    expect(text).not.toContain("nestedhiddenonly");
    expect(text).not.toContain("hiddentailonly");
  });
});
