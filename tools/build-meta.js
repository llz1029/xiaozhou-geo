#!/usr/bin/env node
/**
 * 站点元数据生成器
 * 用法：node tools/build-meta.js
 * 输出：
 *   js/search-index.js  —— 全站搜索索引（浏览器直接以 <script> 加载，兼容 file://）
 *   sitemap.xml         —— 站点地图（lastmod 取页面文件修改时间）
 *
 * 搜索索引结构：
 * {
 *   generated: "YYYY-MM-DD",
 *   pages: [{
 *     url,       // 相对站点根目录的路径
 *     nav,       // 所属栏目：首页 / 景观 / 关于我们 / 专题
 *     title,     // 页面标题（取自各页 <title>，去掉 " - 小洲地理" 后缀）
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
const INDEX_OUTPUT = path.join(ROOT, "js", "search-index.js");
const SITEMAP_OUTPUT = path.join(ROOT, "sitemap.xml");
const SITE = "https://www.xiaozhou.geo";

const PAGE_TEXT_LIMIT = 8000;
const SECTION_TEXT_LIMIT = 2000;
const BLOCKED_ID = /^(main-nav|hero-slide-\d+|toast|lightbox|progress-bar|back-to-top|search-panel)$/;

function readFile(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function today() {
  return new Date().toISOString().slice(0, 10);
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
    .replace(/阅读全文|查看更多|返回首页|收起菜单|打开导航菜单|关闭导航菜单/g, " ")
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

/** 提取带 id 的内容区块（栏目锚点等） */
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

/** 页面标题取自 <title>，去掉统一品牌后缀 */
function pageTitle(html) {
  return toPlainText(matchOne(html, /<title>([\s\S]*?)<\/title>/i)).replace(/\s*-\s*小洲地理$/, "");
}

function buildPages() {
  const pages = [
    { file: "index.html", nav: "首页" },
    { file: "landscape/index.html", nav: "景观" },
    { file: "about/index.html", nav: "关于我们" }
  ].concat(
    storyDirs().map((dir) => ({
      file: "story/" + dir + "/index.html",
      nav: "专题"
    }))
  );

  return pages.map((page) => {
    const html = readFile(page.file);
    const content = extractMainContent(html);
    const h1 = toPlainText(matchOne(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i));

    return {
      url: page.file,
      nav: page.nav,
      title: pageTitle(html) || h1,
      summary: attrValue(html, "description"),
      keywords: attrValue(html, "keywords"),
      text: toPlainText(content).slice(0, PAGE_TEXT_LIMIT),
      sections: extractSections(content)
    };
  });
}

function pageUrl(file) {
  const dir = path.posix.dirname(file);
  return SITE + (dir === "." ? "/" : "/" + dir + "/");
}

function lastmod(file) {
  const modified = fs.statSync(path.join(ROOT, file)).mtime;
  const pad = function (value) {
    return String(value).padStart(2, "0");
  };
  return modified.getFullYear() + "-" + pad(modified.getMonth() + 1) + "-" + pad(modified.getDate());
}

function buildSitemap() {
  const entries = [
    { file: "index.html", changefreq: "weekly", priority: "1.0" },
    { file: "landscape/index.html", changefreq: "monthly", priority: "0.8" },
    { file: "about/index.html", changefreq: "yearly", priority: "0.6" }
  ]
    .concat(
      storyDirs().map((dir) => ({
        file: "story/" + dir + "/index.html",
        changefreq: "monthly",
        priority: "0.6"
      }))
    )
    .concat([{ file: "mobile/index.html", changefreq: "monthly", priority: "0.7" }]);

  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  entries.forEach(function (entry) {
    lines.push(
      "    <url>",
      "        <loc>" + pageUrl(entry.file) + "</loc>",
      "        <lastmod>" + lastmod(entry.file) + "</lastmod>",
      "        <changefreq>" + entry.changefreq + "</changefreq>",
      "        <priority>" + entry.priority + "</priority>",
      "    </url>"
    );
  });
  lines.push("</urlset>");
  return lines.join("\n") + "\n";
}

function build() {
  const pages = buildPages();
  const output = [
    "/*!",
    " * 小洲地理 · 全站搜索索引（自动生成，请勿手工修改）",
    " * 生成命令：node tools/build-meta.js",
    " * 生成时间：" + today(),
    " */",
    "window.XIAOZHOU_SEARCH_INDEX = " + JSON.stringify({ generated: today(), pages: pages }, null, 2) + ";",
    ""
  ].join("\n");

  fs.writeFileSync(INDEX_OUTPUT, output, "utf8");
  fs.writeFileSync(SITEMAP_OUTPUT, buildSitemap(), "utf8");

  const sectionCount = pages.reduce(function (sum, page) {
    return sum + page.sections.length;
  }, 0);
  console.log("已生成 " + path.relative(ROOT, INDEX_OUTPUT) + " 与 " + path.relative(ROOT, SITEMAP_OUTPUT));
  console.log("搜索索引：页面 " + pages.length + " 个，区块 " + sectionCount + " 个");
  console.log("sitemap：URL " + (pages.length + 1) + " 条（含 /mobile/）");
}

build();
