#!/usr/bin/env node
/**
 * 静态资源版本号统一更新
 * 用法：node tools/bump-version.js [版本号]
 *   不带参数时默认取当天日期 YYYYMMDD；与当前版本相同时不做任何修改。
 *
 * 更新范围：
 *   - 全部 HTML 里的 ?v=xxxx 查询串
 *   - js/script.js 里的 ASSET_VERSION（同时用于 search-index.js 与专题占位图）
 *
 * 背景：站点无构建链，缓存失效率先靠查询串版本号；此脚本保证所有引用只改一处。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SCRIPT_FILE = path.join(ROOT, "js", "script.js");
const SKIP_DIRS = new Set([".git", ".tmp", ".screenshots", ".trae-html-share-packages", "node_modules", "mobile-src"]);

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

function defaultToken() {
  const now = new Date();
  const pad = function (value) {
    return String(value).padStart(2, "0");
  };
  return now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
}

const token = process.argv[2] || defaultToken();
if (!/^[0-9A-Za-z_-]+$/.test(token)) {
  console.error("版本号只能包含字母、数字、下划线和连字符：" + token);
  process.exit(1);
}

const script = fs.readFileSync(SCRIPT_FILE, "utf8");
const constMatch = script.match(/var ASSET_VERSION = "([^"]+)";/);
if (!constMatch) {
  console.error("js/script.js 中找不到 ASSET_VERSION");
  process.exit(1);
}
const current = constMatch[1];

let htmlHits = 0;
let htmlFiles = 0;
for (const file of walk(ROOT, (name) => name.endsWith(".html"), [])) {
  const html = fs.readFileSync(file, "utf8");
  const next = html.replace(/\?v=([0-9A-Za-z_-]+)/g, function (whole, value) {
    if (value === token) return whole;
    htmlHits++;
    return "?v=" + token;
  });
  if (next !== html) {
    fs.writeFileSync(file, next, "utf8");
    htmlFiles++;
  }
}

if (current === token && htmlHits === 0) {
  console.log("所有版本号已经是 " + token + "，未做修改（需强制更新请传入新版本号）");
  process.exit(0);
}

if (current !== token) {
  fs.writeFileSync(SCRIPT_FILE, script.replace(constMatch[0], 'var ASSET_VERSION = "' + token + '";'), "utf8");
}

console.log("ASSET_VERSION：" + current + " → " + token);
console.log("HTML 中 ?v=：" + htmlHits + " 处 / " + htmlFiles + " 个文件已更新");
