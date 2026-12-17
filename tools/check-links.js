#!/usr/bin/env node
/**
 * 站内链接与资源完整性检查（零依赖）
 * 用法：node tools/check-links.js    失败时退出码为 1，可用于提交前 / 发版前校验
 *
 * 检查项：
 *   1. 入口文件存在（站点根 index.html 是服务器默认首页，属于全站 URL 契约）
 *   2. 全部 HTML 的站内 href / src / data-src / data-topic(+data-size) 目标存在
 *   3. js/search-index.js 中记录的页面 url 存在
 *   4. 移动端 manifest、构建产物（import.meta.url 资源引用）存在
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set([".git", ".tmp", ".screenshots", ".trae-html-share-packages", "node_modules", "mobile-src"]);
const ENTRY_FILES = [
  "index.html",
  "404.html",
  "mobile/index.html",
  "mobile/manifest.webmanifest",
  "mobile/sw.js"
];
const TOPIC_SIZE_SUFFIX = { square: "", landscape_4_3: "4x3", landscape_16_9: "16x9" };

const problems = [];
const stats = { pages: 0, links: 0, lazy: 0, searchUrls: 0, mobileAssets: 0 };

function rel(file) {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

function walk(dir, filter, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), filter, out);
    } else if (filter(entry.name)) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

/** 目标是否存在（目录按 index.html 解析） */
function targetExists(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return false;
  return fs.statSync(abs).isDirectory() ? fs.existsSync(path.join(abs, "index.html")) : true;
}

function stripQueryHash(url) {
  return url.split("#")[0].split("?")[0];
}

function isExternal(url) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);
}

/** 把页面里的相对/根路径引用解析为相对站点根的 posix 路径；越界返回 null */
function resolveFrom(where, rawUrl) {
  let decoded = rawUrl;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch (error) {
    decoded = rawUrl;
  }
  const joined = decoded.startsWith("/")
    ? path.posix.normalize(decoded.slice(1))
    : path.posix.normalize(path.posix.join(path.posix.dirname(where), decoded));
  if (joined === ".." || joined.startsWith("../")) return null;
  return joined === "" || joined === "." ? "index.html" : joined;
}

function attr(tag, name) {
  const match = new RegExp("\\b" + name + "=(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag);
  return match ? (match[1] || match[2] || match[3] || "").trim() : "";
}

function checkPageReference(where, rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url || isExternal(url)) return;
  const target = stripQueryHash(url);
  if (!target) return;
  stats.links++;
  const resolved = resolveFrom(where, target);
  if (!resolved) {
    problems.push(where + " -> " + url + "（越出站点根目录）");
    return;
  }
  if (!targetExists(resolved)) problems.push(where + " -> " + url);
}

function checkEntries() {
  for (const entry of ENTRY_FILES) {
    if (!targetExists(entry)) problems.push("(入口文件) -> " + entry + " 缺失");
  }
}

function checkHtml() {
  const htmlFiles = walk(ROOT, (name) => name.endsWith(".html"), []);
  for (const file of htmlFiles) {
    const where = rel(file);
    const html = fs.readFileSync(file, "utf8");
    stats.pages++;

    const attrRe = /(?:^|[\s"'<])(?:href|src)=("([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let match;
    while ((match = attrRe.exec(html)) !== null) {
      checkPageReference(where, match[2] || match[3] || match[4] || "");
    }

    const imgRe = /<img\b[^>]*>/gi;
    while ((match = imgRe.exec(html)) !== null) {
      const tag = match[0];
      const lazySrc = attr(tag, "data-src");
      if (lazySrc) {
        stats.lazy++;
        checkPageReference(where, lazySrc);
      }
      const topic = attr(tag, "data-topic");
      if (topic) {
        const size = attr(tag, "data-size") || "square";
        const suffix = TOPIC_SIZE_SUFFIX[size];
        if (suffix === undefined) {
          problems.push(where + " -> 未知 data-size: " + size);
          continue;
        }
        stats.lazy++;
        const topicPath = "assets/topics/" + topic + (suffix ? "-" + suffix : "") + ".jpg";
        if (!targetExists(topicPath)) problems.push(where + " -> " + topicPath);
      }
    }
  }
}

function checkSearchIndex() {
  const indexPath = path.join(ROOT, "js", "search-index.js");
  if (!fs.existsSync(indexPath)) return;
  const code = fs.readFileSync(indexPath, "utf8");
  const urlRe = /"url":\s*"([^"]+)"/g;
  let match;
  while ((match = urlRe.exec(code)) !== null) {
    stats.searchUrls++;
    const target = stripQueryHash(match[1]);
    if (!targetExists(target)) problems.push("js/search-index.js -> " + match[1]);
  }
}

function checkMobile() {
  const mobileDir = path.join(ROOT, "mobile");
  if (!fs.existsSync(mobileDir)) return;

  const manifestPath = path.join(mobileDir, "manifest.webmanifest");
  if (fs.existsSync(manifestPath)) {
    let manifest = null;
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    } catch (error) {
      problems.push("mobile/manifest.webmanifest -> JSON 解析失败: " + error.message);
    }
    if (manifest) {
      const refs = [manifest.start_url].concat((manifest.icons || []).map((icon) => icon && icon.src));
      for (const ref of refs.filter(Boolean)) {
        const resolved = resolveFrom("mobile/manifest.webmanifest", ref);
        stats.links++;
        if (!resolved || !targetExists(resolved)) problems.push("mobile/manifest.webmanifest -> " + ref);
      }
    }
  }

  const bundles = walk(mobileDir, (name) => name.endsWith(".js"), []).filter((file) => !/sw\.js$/.test(file));
  for (const file of bundles) {
    const where = rel(file);
    const code = fs.readFileSync(file, "utf8");
    const re = /new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url\s*\)/g;
    let match;
    while ((match = re.exec(code)) !== null) {
      stats.mobileAssets++;
      const resolved = resolveFrom(where, stripQueryHash(match[1]));
      if (!resolved || !targetExists(resolved)) problems.push(where + " -> " + match[1]);
    }
  }
}

checkEntries();
checkHtml();
checkSearchIndex();
checkMobile();

if (problems.length) {
  const shown = problems.slice(0, 40);
  console.error("站内检查未通过，共 " + problems.length + " 个问题：");
  shown.forEach(function (item) {
    console.error("  ✗ " + item);
  });
  if (problems.length > shown.length) console.error("  … 另有 " + (problems.length - shown.length) + " 条未显示");
  process.exit(1);
}

console.log(
  "站内检查通过：" +
    stats.pages + " 个页面 / " +
    stats.links + " 条链接 / " +
    stats.lazy + " 条懒加载图片 / " +
    stats.searchUrls + " 条搜索索引 / " +
    stats.mobileAssets + " 条移动端资源引用"
);
