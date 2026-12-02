#!/usr/bin/env node
/**
 * 全站搜索索引生成器
 * 用法：node tools/build-search-index.js
 * 输出：js/search-index.js（浏览器直接以 <script> 加载，兼容 file://）
 *
 * 索引结构：
 * {
 *   generated: "YYYY-MM-DD",
 *   pages: [{
 *     url,       // 相对站点根目录的路径
 *     nav,       // 所属栏目：首页 / 景观 / 关于我们 / 专题
 *     title,     // 页面标题
 *     summary,   // meta description
 *     keywords,  // meta keywords
 *     text,      // 正文纯文本（用于全文检索）
 *     sections: [{ id, label, text }]  // 带 id 的内容区块（用于锚点直达）
 *   }]
 * }
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.join(ROOT, "js", "search-index.js");

const PAGE_TEXT_LIMIT = 8000;
const SECTION_TEXT_LIMIT = 2000;
const BLOCKED_ID = /^(main-nav|hero-slide-\d+|toast|lightbox|progress-bar|back-to-top|search-panel)$/;

function readFile(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&hellip;/g, "…")
    .replace(/&times;/g, "×")
    .replace(/&#(\d+);/g, function (_, code) {
      return String.fromCharCode(Number(code));
    })
    .replace(/&#x([0-9a-f]+);/gi, function (_, code) {
      return String.fromCharCode(parseInt(code, 16));
    });
}

function toPlainText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/阅读全文|查看更多|返回首页|点击分类直达图鉴|收起菜单|打开导航菜单|关闭导航菜单/g, " ")
    .replace(/[›«»←→↑↓❮❯]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchOne(html, pattern) {
  const result = html.match(pattern);
  return result ? result[1].trim() : "";
}

function attrValue(html, name) {
  const result = html.match(
    new RegExp("<meta\\s+name=[\"']?" + name + "[\"']?\\s+content=(?:\"([^\"]*)\"|'([^']*)'|([^>\\s]+))", "i")
  );
  if (!result) return "";
  return decodeEntities((result[1] || result[2] || result[3] || "").trim());
}

/** 去掉页头、导航与页脚，保留正文区域 */
function extractMainContent(html) {
  const body = matchOne(html, /<body[^>]*>([\s\S]*)<\/body>/i) || html;
  return body
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ");
}

/** 提取带 id 的内容区块（图鉴条目、栏目锚点等） */
function extractSections(html) {
  const sections = [];
  const pattern = /<(article|aside|div|section)\b[^>]*\bid=(["']?)([\w-]+)\2[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;

  while ((match = pattern.exec(html)) !== null) {
    const id = match[3];
    if (BLOCKED_ID.test(id)) continue;

    const inner = match[4];
    const label =
      matchOne(inner, /<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
      matchOne(inner, /<h2[^>]*>([\s\S]*?)<\/h2>/i) ||
      matchOne(inner, /<h3[^>]*>([\s\S]*?)<\/h3>/i) ||
      id;
    const text = toPlainText(inner).slice(0, SECTION_TEXT_LIMIT);
    if (!text) continue;

    sections.push({
      id: id,
      label: toPlainText(label),
      text: text
    });
  }
  return sections;
}

function storyDirs() {
  const storyRoot = path.join(ROOT, "story");
  if (!fs.existsSync(storyRoot)) return [];
  return fs
    .readdirSync(storyRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(storyRoot, name, "index.html")))
    .sort();
}

function buildPages() {
  const pages = [
    { file: "index.html", nav: "首页", title: "小洲地理 · 探索中国大好河山" },
    { file: "landscape/index.html", nav: "景观", title: "中国景观地图 · 小洲地理" },
    { file: "about/index.html", nav: "关于我们", title: "关于小洲地理" }
  ].concat(
    storyDirs().map((dir) => ({
      file: "story/" + dir + "/index.html",
      nav: "专题",
      title: ""
    }))
  );

  return pages.map((page) => {
    const html = readFile(page.file);
    const content = extractMainContent(html);
    const h1 = toPlainText(matchOne(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i));
    const title = page.title || h1 || toPlainText(matchOne(html, /<title>([\s\S]*?)<\/title>/i));

    return {
      url: page.file,
      nav: page.nav,
      title: title,
      summary: attrValue(html, "description"),
      keywords: attrValue(html, "keywords"),
      text: toPlainText(content).slice(0, PAGE_TEXT_LIMIT),
      sections: extractSections(content)
    };
  });
}

function build() {
  const pages = buildPages();
  const output = [
    "/*!",
    " * 小洲地理 · 全站搜索索引（自动生成，请勿手工修改）",
    " * 生成命令：node tools/build-search-index.js",
    " * 生成时间：" + new Date().toISOString().slice(0, 10),
    " */",
    "window.XIAOZHOU_SEARCH_INDEX = " + JSON.stringify({ generated: new Date().toISOString().slice(0, 10), pages: pages }, null, 2) + ";",
    ""
  ].join("\n");

  fs.writeFileSync(OUTPUT, output, "utf8");

  const sectionCount = pages.reduce((sum, page) => sum + page.sections.length, 0);
  console.log("已生成 " + path.relative(ROOT, OUTPUT));
  console.log("页面：" + pages.length + " 个，区块：" + sectionCount + " 个");
}

build();
