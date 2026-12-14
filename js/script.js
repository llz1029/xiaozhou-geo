/*!
 * 小洲地理 · 站点脚本
 * 结构：工具函数 → 图片懒加载 → 焦点轮播 → 全站搜索 → 图片灯箱
 *       → 阅读进度 → 主导航 → 滚动入场 → 图鉴缩略图 → 图鉴锚点
 * 说明：单文件、无依赖、纯原生实现，可直接以 file:// 打开运行。
 *      全站搜索数据来自 js/search-index.js（由 tools/build-search-index.js 生成）。
 */
(function () {
  "use strict";

  /* ============================================================
   * 1. 通用工具
   * ========================================================== */

  var $ = function (selector, root) {
    return (root || document).querySelector(selector);
  };

  var $$ = function (selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  };

  var reduceMotion = function () {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  };

  var toastTimer = 0;

  /** 顶部轻提示 */
  function toast(message) {
    var node = document.getElementById("toast");
    if (!node) {
      node = document.createElement("div");
      node.id = "toast";
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      node.classList.remove("show");
    }, 2200);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /** 站点根目录：依据 js/script.js 的地址推导，兼容多级子目录与 file:// */
  function siteRoot() {
    var script = document.querySelector('script[src*="js/script.js"]');
    var attr = script ? script.getAttribute("src").replace(/js\/script\.js.*$/, "") : "";
    return new URL(attr || "./", window.location.href);
  }

  function prefersHashlessScroll() {
    return reduceMotion() ? "auto" : "smooth";
  }

  /** 滚动到元素，并为固定页头留出偏移 */
  function scrollToElement(element) {
    if (!element) return;
    var header = $(".site-header");
    var offset = (header ? header.getBoundingClientRect().height : 0) + 16;
    var top = element.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: prefersHashlessScroll() });
  }

  /* ============================================================
   * 2. 图片懒加载与占位图
   * ========================================================== */

  var IMAGE_SELECTOR = "img[data-src]:not([data-hold]), img[data-topic]:not([data-hold])";
  var TOPIC_IMAGE_VERSION = "1795248935132";
  var TOPIC_SIZE_SUFFIX = {
    square: "",
    landscape_4_3: "4x3",
    landscape_16_9: "16x9"
  };
  var PLACEHOLDER_IMAGE =
    "data:image/svg+xml," +
    encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'>" +
        "<rect width='160' height='90' fill='#f2f0eb'/>" +
        "<path d='M0 72 34 44l20 18 24-26 36 34v20H0z' fill='#ddd9d0'/>" +
        "<circle cx='118' cy='26' r='9' fill='#e6e2da'/>" +
        "<text x='80' y='84' fill='#a8a29a' font-size='7' font-family='sans-serif' text-anchor='middle'>小洲地理</text>" +
        "</svg>"
    );

  /** 专题占位图地址：assets/topics/{topic}[-4x3|-16x9].jpg */
  function topicImageUrl(topic, size) {
    var base = new URL("assets/topics/", siteRoot()).href;
    var suffix = TOPIC_SIZE_SUFFIX[size || "square"];
    return base + topic + (suffix ? "-" + suffix : "") + ".jpg?v=" + TOPIC_IMAGE_VERSION;
  }

  function resolveImageSrc(img) {
    return img.dataset.src || topicImageUrl(img.dataset.topic, img.dataset.size);
  }

  function mountImage(img) {
    if (img.dataset.mounted) return;
    img.dataset.mounted = "1";
    img.classList.add("media-pending");
    img.addEventListener("load", function () {
      img.classList.remove("media-pending");
    });
    img.addEventListener("error", function () {
      if (img.dataset.failed) return;
      img.dataset.failed = "1";
      img.classList.remove("media-pending");
      img.classList.add("media-fallback");
      img.src = PLACEHOLDER_IMAGE;
    });
    img.src = resolveImageSrc(img);
  }

  function initLazyImages() {
    var images = $$(IMAGE_SELECTOR);
    if (!images.length) return;

    images.forEach(function (img) {
      if (img.hasAttribute("data-eager")) mountImage(img);
    });

    var pending = images.filter(function (img) {
      return !img.dataset.mounted;
    });
    if (!pending.length) return;

    if (!("IntersectionObserver" in window)) {
      pending.forEach(mountImage);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          mountImage(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "400px 0px" }
    );

    pending.forEach(function (img) {
      observer.observe(img);
    });
  }

  /* ============================================================
   * 3. 焦点轮播（首页焦点区、关于页山河影像）
   * ========================================================== */

  function initCarousel(root) {
    var slides = $$("[data-slide]", root);
    var dots = $$(".carousel-dots button", root);
    var triggers = $$("[data-slide-target]", root);
    var prev = $(".carousel-arrow.prev", root);
    var next = $(".carousel-arrow.next", root);
    if (slides.length < 2 || !prev || !next) return;

    var state = { index: 0, timer: 0, pausedByUser: false };
    var reduced = reduceMotion();

    function show(index) {
      state.index = (index + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        var active = i === state.index;
        slide.classList.toggle("is-active", active);
        slide.setAttribute("aria-hidden", String(!active));
        slide.toggleAttribute("inert", !active);
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === state.index);
        dot.setAttribute("aria-current", String(i === state.index));
      });
      triggers.forEach(function (trigger, i) {
        trigger.classList.toggle("is-active", i === state.index);
        trigger.setAttribute("aria-current", String(i === state.index));
      });
    }

    function stopAuto() {
      clearInterval(state.timer);
      state.timer = 0;
    }

    function startAuto() {
      stopAuto();
      if (reduced || state.pausedByUser) return;
      state.timer = setInterval(function () {
        show(state.index + 1);
      }, 4000);
    }

    function goTo(index) {
      state.pausedByUser = false;
      show(index);
      startAuto();
    }

    function handleKeydown(event) {
      if (event.target.closest("button, a")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        goTo(state.index + (event.key === "ArrowLeft" ? -1 : 1));
        return;
      }
      if (event.key === " ") {
        event.preventDefault();
        if (state.timer) {
          state.pausedByUser = true;
          stopAuto();
        } else {
          state.pausedByUser = false;
          startAuto();
        }
      }
    }

    function handleVisibility() {
      if (document.hidden) stopAuto();
      else if (!state.pausedByUser) startAuto();
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () {
        goTo(i);
      });
    });
    triggers.forEach(function (trigger, i) {
      trigger.addEventListener("click", function () {
        goTo(i);
      });
    });
    prev.addEventListener("click", function () {
      goTo(state.index - 1);
    });
    next.addEventListener("click", function () {
      goTo(state.index + 1);
    });

    // 触屏左右滑动切换焦点图
    var touchStartX = 0;
    var touchStartY = 0;
    var touchTracking = false;
    var suppressClickUntil = 0;

    root.addEventListener(
      "touchstart",
      function (event) {
        if (event.touches.length !== 1 || !event.target.closest("[data-slide]")) return;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        touchTracking = true;
      },
      { passive: true }
    );

    root.addEventListener(
      "touchend",
      function (event) {
        if (!touchTracking) return;
        touchTracking = false;
        var touch = event.changedTouches[0];
        var dx = touch.clientX - touchStartX;
        var dy = touch.clientY - touchStartY;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        goTo(state.index + (dx < 0 ? 1 : -1));
        suppressClickUntil = Date.now() + 400;
      },
      { passive: true }
    );

    // 滑动结束后的合成 click 会打开图上链接，需要拦截一次
    root.addEventListener(
      "click",
      function (event) {
        if (Date.now() >= suppressClickUntil) return;
        event.preventDefault();
        event.stopPropagation();
      },
      true
    );

    root.addEventListener("keydown", handleKeydown);
    root.addEventListener("mouseenter", stopAuto);
    root.addEventListener("mouseleave", startAuto);
    document.addEventListener("visibilitychange", handleVisibility);
    root.setAttribute("tabindex", "0");
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "轮播");

    show(0);
    startAuto();
  }

  function initCarousels() {
    $$("[data-carousel]").forEach(initCarousel);
  }

  /* ============================================================
   * 4. 全站搜索
   *    - 数据：window.XIAOZHOU_SEARCH_INDEX（js/search-index.js）
   *    - 行为：跨页面检索 → 结果面板 → 跳转到对应页面/锚点
   *    - 目标页：带 ?q= 时高亮并定位首个命中内容
   * ========================================================== */

  var HIGHLIGHT_SELECTOR = [
    ".hero-focus",
    ".card",
    ".feature-text",
    ".rank-list li",
    ".guide-item",
    ".about-intro",
    ".about-side",
    ".team-card",
    ".gallery",
    ".article-body p"
  ].join(", ");

  var SEARCH_RESULT_LIMIT = 8;

  /** 把分页索引摊平为可检索记录 */
  function buildCorpus() {
    var index = window.XIAOZHOU_SEARCH_INDEX;
    if (!index || !Array.isArray(index.pages)) return [];

    var corpus = [];
    index.pages.forEach(function (page) {
      var lead = [page.nav || "", page.title || "", page.summary || "", page.keywords || ""].join(" ");

      corpus.push({
        url: page.url,
        hash: "",
        nav: page.nav || "",
        label: "",
        pageTitle: page.title || page.nav || "",
        lead: lead,
        text: page.text || page.summary || ""
      });

      (page.sections || []).forEach(function (section) {
        corpus.push({
          url: page.url,
          hash: section.id || "",
          nav: page.nav || "",
          label: section.label || "",
          pageTitle: page.title || page.nav || "",
          lead: (section.label || "") + " " + lead,
          text: section.text || ""
        });
      });
    });
    return corpus;
  }

  /** 依据关键词给记录打分：标题/摘要/关键词命中权重高于正文 */
  function scoreCorpus(corpus, terms) {
    var matched = [];

    corpus.forEach(function (item) {
      var lead = item.lead.toLowerCase();
      var body = (item.text || "").toLowerCase();
      var score = 0;

      for (var i = 0; i < terms.length; i++) {
        var term = terms[i];
        if (lead.indexOf(term) >= 0) {
          score += 12;
        } else if (body.indexOf(term) >= 0) {
          score += 2;
        } else {
          return;
        }
      }
      if (item.hash) score += 1;
      matched.push({ item: item, score: score });
    });

    matched.sort(function (a, b) {
      return b.score - a.score;
    });
    return matched;
  }

  /** 摘要：截取命中词附近的文本，并用 <mark> 标记命中 */
  function makeSnippet(text, terms) {
    var source = String(text || "");
    if (!source) return "";

    var lower = source.toLowerCase();
    var at = -1;
    terms.forEach(function (term) {
      var found = lower.indexOf(term);
      if (found >= 0 && (at < 0 || found < at)) at = found;
    });
    if (at < 0) at = 0;

    var start = Math.max(0, at - 28);
    var end = Math.min(source.length, start + 96);
    start = Math.max(0, Math.min(start, end - 96));

    var safe = escapeHtml(source.slice(start, end).replace(/\s+/g, " "));
    terms.forEach(function (term) {
      var pattern = new RegExp(escapeRegExp(escapeHtml(term)), "gi");
      safe = safe.replace(pattern, function (hit) {
        return "<mark>" + hit + "</mark>";
      });
    });

    return (start > 0 ? "…" : "") + safe + (end < source.length ? "…" : "");
  }

  function initSearch() {
    var form = $(".search-box");
    if (!form) return;
    var input = $("input", form);
    if (!input) return;

    var panel = createPanel(form);
    var status = $(".search-panel-count", panel);
    var list = $(".search-results", panel);
    var empty = $(".search-panel-empty", panel);
    var clearButton = createClearButton(form);

    // 搜索索引按需加载：首次聚焦或输入时才请求 js/search-index.js
    var corpus = null;
    var indexState = "idle";
    var indexQueue = [];
    var activeIndex = -1;
    var inputTimer = 0;
    var queryToken = 0;

    function ensureIndex(done) {
      if (indexState === "ready" || indexState === "failed") {
        done();
        return;
      }
      if (done) indexQueue.push(done);
      if (indexState === "loading") return;
      indexState = "loading";

      var script = document.createElement("script");
      script.src = new URL("js/search-index.js?v=20261214", siteRoot()).href;
      script.onload = function () {
        corpus = buildCorpus();
        indexState = corpus.length ? "ready" : "failed";
        indexQueue.splice(0).forEach(function (callback) {
          callback();
        });
      };
      script.onerror = function () {
        indexState = "failed";
        indexQueue.splice(0).forEach(function (callback) {
          callback();
        });
      };
      document.head.appendChild(script);
    }

    function createPanel(anchorForm) {
      var node = document.createElement("div");
      node.className = "search-panel";
      node.id = "search-panel";
      node.setAttribute("aria-label", "全站搜索结果");
      node.hidden = true;
      node.innerHTML =
        '<p class="search-panel-status">' +
        '<span class="search-panel-count" role="status"></span>' +
        '<span class="search-panel-hint" aria-hidden="true">↑↓ 选择 · Enter 打开</span>' +
        "</p>" +
        '<ul class="search-results"></ul>' +
        '<p class="search-panel-empty" hidden></p>';
      (anchorForm.closest(".site-header") || document.body).appendChild(node);
      return node;
    }

    function createClearButton(anchorForm) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "search-clear";
      button.setAttribute("aria-label", "清空搜索内容");
      anchorForm.appendChild(button);
      return button;
    }

    function closePanel() {
      panel.hidden = true;
      activeIndex = -1;
    }

    function updateClear() {
      clearButton.classList.toggle("is-on", !!input.value.trim());
    }

    function buildHref(item, query) {
      var url = new URL(item.url, siteRoot());
      if (query) url.searchParams.set("q", query);
      if (item.hash) url.hash = item.hash;
      return url.href;
    }

    function showLoading() {
      panel.hidden = false;
      panel.classList.add("is-empty");
      status.textContent = "正在加载搜索数据…";
      list.innerHTML = "";
      empty.hidden = true;
    }

    function showIndexError() {
      panel.hidden = false;
      panel.classList.add("is-empty");
      status.textContent = "搜索暂不可用";
      list.innerHTML = "";
      empty.hidden = false;
      empty.textContent = "搜索索引加载失败，请刷新页面后重试。";
    }

    function render(query, items) {
      list.innerHTML = "";
      panel.hidden = false;
      list.scrollTop = 0;
      activeIndex = -1;

      panel.classList.toggle("is-empty", !items.length);

      if (!items.length) {
        status.textContent = "未找到相关页面";
        empty.hidden = false;
        empty.textContent = "没有匹配「" + query + "」的页面，试试其他关键词。";
        return;
      }

      status.innerHTML = "找到 <strong>" + items.length + "</strong> 个相关页面";
      empty.hidden = true;

      items.forEach(function (result) {
        var item = result.item;
        var li = document.createElement("li");
        var link = document.createElement("a");
        link.className = "search-result" + (item.label ? "" : " is-page");
        link.href = buildHref(item, query);
        link.setAttribute("aria-label", item.label ? item.pageTitle + " · " + item.label : item.pageTitle);

        var head = document.createElement("span");
        head.className = "search-result-head";

        var badge = document.createElement("span");
        badge.className = "search-result-badge";
        badge.textContent = item.nav;

        var pageName = document.createElement("span");
        pageName.className = "search-result-page";
        pageName.textContent = item.pageTitle;

        head.appendChild(badge);
        head.appendChild(pageName);
        link.appendChild(head);

        if (item.label) {
          var title = document.createElement("span");
          title.className = "search-result-title";
          title.textContent = item.label;
          link.appendChild(title);
        }

        var snippet = document.createElement("span");
        snippet.className = "search-result-snippet";
        snippet.innerHTML = makeSnippet(item.text, query.toLowerCase().split(/\s+/).filter(Boolean));
        link.appendChild(snippet);

        var arrow = document.createElement("span");
        arrow.className = "search-result-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "›";
        link.appendChild(arrow);

        li.appendChild(link);
        list.appendChild(li);
      });
    }

    function runSearch(query) {
      var terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!terms.length || !corpus) return [];

      var seen = Object.create(null);
      var unique = [];
      scoreCorpus(corpus, terms).forEach(function (entry) {
        if (seen[entry.item.url]) return;
        seen[entry.item.url] = true;
        unique.push(entry);
      });
      return unique.slice(0, SEARCH_RESULT_LIMIT);
    }

    function handleInput() {
      clearTimeout(inputTimer);
      updateClear();
      var query = input.value.trim();

      if (!query) {
        closePanel();
        return;
      }

      inputTimer = window.setTimeout(function () {
        var current = input.value.trim();
        if (!current) return;
        if (indexState === "failed") {
          showIndexError();
          return;
        }
        if (indexState !== "ready") {
          showLoading();
          var token = ++queryToken;
          ensureIndex(function () {
            if (token !== queryToken) return;
            var latest = input.value.trim();
            if (!latest) return;
            if (indexState === "failed") {
              showIndexError();
              return;
            }
            render(latest, runSearch(latest));
          });
          return;
        }
        render(current, runSearch(current));
      }, 120);
    }

    function submitSearch() {
      var query = input.value.trim();
      if (!query) {
        toast("请输入搜索关键词");
        input.focus();
        return;
      }

      if (indexState === "failed") {
        showIndexError();
        return;
      }

      if (indexState !== "ready") {
        showLoading();
        ensureIndex(function () {
          var latest = input.value.trim() || query;
          if (indexState === "failed") {
            showIndexError();
            return;
          }
          render(latest, runSearch(latest));
          input.focus();
        });
        return;
      }

      // 点击「搜索」或回车：执行检索并就地展示结果，由用户选择具体页面
      render(query, runSearch(query));
      input.focus();
    }

    function highlightMatches(keyword) {
      var needle = keyword.trim().toLowerCase();
      if (!needle) return;

      var targets = $$(HIGHLIGHT_SELECTOR).filter(function (element) {
        return element.textContent.toLowerCase().indexOf(needle) >= 0;
      });
      if (!targets.length) return;

      targets.forEach(function (element) {
        element.classList.add("search-hit");
      });
      if (!window.location.hash) scrollToElement(targets[0]);

      window.setTimeout(function () {
        targets.forEach(function (element) {
          element.classList.remove("search-hit");
        });
      }, 3000);
    }

    function moveActive(step) {
      var links = $$(".search-result", list);
      if (!links.length) return;
      activeIndex = (activeIndex + step + links.length) % links.length;
      links.forEach(function (link, i) {
        link.classList.toggle("is-active", i === activeIndex);
      });
      links[activeIndex].scrollIntoView({ block: "nearest" });
    }

    function clearQueryParam() {
      var url = new URL(window.location.href);
      if (!url.searchParams.has("q")) return;
      url.searchParams.delete("q");
      try {
        window.history.replaceState(null, "", url);
      } catch (error) {
        /* file:// 下个别浏览器禁止改写地址，忽略即可 */
      }
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      submitSearch();
    });

    input.addEventListener("focus", function () {
      if (indexState === "idle") ensureIndex();
    });
    input.addEventListener("input", handleInput);

    input.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (input.value) {
          input.value = "";
          updateClear();
          closePanel();
          clearQueryParam();
        } else {
          closePanel();
        }
        return;
      }
      if (panel.hidden) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveActive(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveActive(-1);
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        var links = $$(".search-result", list);
        if (links[activeIndex]) links[activeIndex].click();
      }
    });

    clearButton.addEventListener("click", function () {
      input.value = "";
      updateClear();
      closePanel();
      clearQueryParam();
      input.focus();
      toast("已清空搜索");
    });

    document.addEventListener("click", function (event) {
      if (panel.hidden) return;
      if (form.contains(event.target) || panel.contains(event.target)) return;
      closePanel();
    });

    // 从搜索结果页进入时：回填关键词、高亮并定位命中内容
    var initialQuery = new URLSearchParams(window.location.search).get("q");
    if (initialQuery) {
      input.value = initialQuery;
      updateClear();
      highlightMatches(initialQuery);
    }
  }

  /* ============================================================
   * 5. 图片灯箱
   * ========================================================== */

  function initLightbox() {
    var images = $$(
      ".card img:not([data-hold]), .feature img:not([data-hold]), .article-body img:not([data-hold])"
    ).filter(function (img) {
      return !img.closest("a");
    });
    if (!images.length) return;

    var box = document.createElement("div");
    box.id = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "图片预览");
    box.innerHTML = [
      '<button type="button" class="lb-close" aria-label="关闭">&times;</button>',
      '<button type="button" class="lb-prev" aria-label="上一张">&#10094;</button>',
      '<img class="lb-img" src="" alt="">',
      '<button type="button" class="lb-next" aria-label="下一张">&#10095;</button>',
      '<p class="lb-counter" aria-live="polite"></p>'
    ].join("");
    document.body.appendChild(box);
    box.setAttribute("aria-hidden", "true");

    var image = $(".lb-img", box);
    var counter = $(".lb-counter", box);
    var closeButton = $(".lb-close", box);
    var index = 0;
    var lastFocus = null;

    function showAt(next) {
      index = (next + images.length) % images.length;
      if (!box.classList.contains("show")) lastFocus = document.activeElement;
      image.src = images[index].src || resolveImageSrc(images[index]);
      image.alt = images[index].alt;
      counter.textContent = index + 1 + " / " + images.length;
      box.classList.add("show");
      box.setAttribute("aria-hidden", "false");
      document.body.classList.add("is-locked");
      closeButton.focus();
      preloadNeighbors(index);
    }

    function preloadNeighbors(current) {
      [current - 1, current + 1].forEach(function (i) {
        var neighbor = images[(i + images.length) % images.length];
        var preload = new Image();
        preload.src = neighbor.src || resolveImageSrc(neighbor);
      });
    }

    function trapFocus(event) {
      var buttons = $$("button", box);
      if (!buttons.length) return;
      var first = buttons[0];
      var last = buttons[buttons.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    }

    function close() {
      box.classList.remove("show");
      box.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-locked");
      if (lastFocus) lastFocus.focus();
    }

    function handleKeydown(event) {
      if (box.classList.contains("show")) {
        if (event.key === "Escape") close();
        else if (event.key === "ArrowLeft") showAt(index - 1);
        else if (event.key === "ArrowRight") showAt(index + 1);
        else if (event.key === "Tab") trapFocus(event);
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      var position = images.indexOf(event.target);
      if (position < 0) return;
      event.preventDefault();
      showAt(position);
    }

    images.forEach(function (img) {
      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "查看大图：" + (img.alt || "景观图片"));
    });

    document.addEventListener("click", function (event) {
      var position = images.indexOf(event.target);
      if (position >= 0) showAt(position);
    });
    document.addEventListener("keydown", handleKeydown);
    closeButton.addEventListener("click", close);
    $(".lb-prev", box).addEventListener("click", function () {
      showAt(index - 1);
    });
    $(".lb-next", box).addEventListener("click", function () {
      showAt(index + 1);
    });
    box.addEventListener("click", function (event) {
      if (event.target === box) close();
    });
  }

  /* ============================================================
   * 6. 阅读进度条与返回顶部
   * ========================================================== */

  function initReadingProgress() {
    var bar = document.createElement("div");
    bar.id = "progress-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", "阅读进度");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    document.body.appendChild(bar);

    var topButton = document.createElement("button");
    topButton.type = "button";
    topButton.id = "back-to-top";
    topButton.textContent = "↑";
    topButton.setAttribute("aria-label", "返回顶部");
    document.body.appendChild(topButton);

    function update() {
      var scrolled = window.scrollY;
      var total = document.documentElement.scrollHeight - window.innerHeight;
      var percent = total > 0 ? Math.min(100, (scrolled / total) * 100) : 0;

      bar.style.transform = "scaleX(" + percent / 100 + ")";
      bar.classList.toggle("is-active", percent > 0.5 && percent < 99.5);
      bar.setAttribute("aria-valuenow", String(Math.round(percent)));
      topButton.classList.toggle("show", scrolled > 300);
    }

    var ticking = false;
    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        update();
        ticking = false;
      });
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    topButton.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    update();
    initNavState();
    initNavToggle();
  }

  /* ============================================================
   * 7. 主导航（当前页高亮、移动端菜单）
   * ========================================================== */

  function initNavState() {
    var current = window.location.pathname.replace(/\/index\.html$/, "/");
    $$(".main-nav a").forEach(function (link) {
      var target = new URL(link.href, window.location.href).pathname.replace(/\/index\.html$/, "/");
      if (target === current) link.setAttribute("aria-current", "page");
    });
  }

  function initNavToggle() {
    var nav = $(".main-nav");
    if (!nav) return;

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "nav-toggle";
    toggle.textContent = "☰ 菜单";
    toggle.setAttribute("aria-label", "打开导航菜单");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "main-nav");
    nav.before(toggle);

    function setOpen(open) {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "关闭导航菜单" : "打开导航菜单");
      toggle.textContent = open ? "✕ 收起菜单" : "☰ 菜单";
      document.body.classList.toggle("is-locked", open);
      if (open) {
        var firstLink = $("a", nav);
        if (firstLink) firstLink.focus();
      }
    }

    function closeAndRestoreFocus() {
      setOpen(false);
      toggle.focus();
    }

    toggle.addEventListener("click", function () {
      setOpen(!nav.classList.contains("open"));
    });
    nav.addEventListener("click", function (event) {
      if (event.target.tagName === "A") setOpen(false);
    });
    document.addEventListener("click", function (event) {
      if (!nav.classList.contains("open")) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      setOpen(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("open")) closeAndRestoreFocus();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 768 && nav.classList.contains("open")) setOpen(false);
    });
  }

  /* ============================================================
   * 8. 滚动入场动画
   * ========================================================== */

  var REVEAL_SELECTOR = [
    ".card",
    ".team-card",
    ".rank-list li",
    ".feature",
    ".gallery",
    ".about-intro",
    ".about-side",
    ".footer-col"
  ];
  var REVEAL_KEYFRAMES = [{ opacity: 0 }, { opacity: 1 }];

  function initReveal() {
    if (reduceMotion() || !("IntersectionObserver" in window) || !Element.prototype.animate) return;

    var targets = [];
    REVEAL_SELECTOR.forEach(function (selector) {
      $$(selector).forEach(function (element) {
        targets.push(element);
      });
    });
    if (!targets.length) return;

    // 刷新后若浏览器恢复了滚动位置，或元素首屏已可见，都不做入场动画，避免闪一下
    if (window.scrollY > 0) return;

    var viewportHeight = window.innerHeight;
    var pending = [];
    targets.forEach(function (element) {
      if (element.getBoundingClientRect().top < viewportHeight) return;
      element.classList.add("reveal-pending");
      pending.push(element);
    });
    if (!pending.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.animate(REVEAL_KEYFRAMES, {
            duration: 450,
            easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
            fill: "backwards"
          });
          entry.target.classList.remove("reveal-pending");
          observer.unobserve(entry.target);
        });
      },
      // 提前 180px 触发，动画在进入视口前就完成大半，滚到眼前时不再突现
      { threshold: 0, rootMargin: "0px 0px 180px 0px" }
    );

    pending.forEach(function (element) {
      observer.observe(element);
    });
  }

  /* ============================================================
   * 9. 景观图鉴缩略图
   * ========================================================== */

  function createThumbSkeleton() {
    var skeleton = document.createElement("span");
    skeleton.className = "guide-thumb guide-thumb--skeleton";
    skeleton.setAttribute("aria-hidden", "true");
    return skeleton;
  }

  function mountGuideThumb(item) {
    var heading = $("h3", item);
    var topic = item.dataset.topic;
    if (!topic || $(".guide-thumb", item)) return;

    var label = heading ? heading.textContent.trim() : topic;
    var src = item.dataset.src || topicImageUrl(topic);
    var skeleton = createThumbSkeleton();
    var thumb = document.createElement("img");

    thumb.className = "guide-thumb";
    thumb.alt = label + "示意图";
    thumb.width = 96;
    thumb.height = 96;
    thumb.loading = "lazy";
    thumb.decoding = "async";
    thumb.addEventListener("load", function () {
      thumb.classList.add("guide-thumb--ready");
      skeleton.remove();
    });
    thumb.addEventListener("error", function () {
      if (thumb.dataset.failed) return;
      thumb.dataset.failed = "1";
      thumb.classList.add("guide-thumb--ready");
      skeleton.remove();
      thumb.src = PLACEHOLDER_IMAGE;
    });
    thumb.src = src;

    item.prepend(skeleton, thumb);
  }

  function initGuideThumbs() {
    var items = $$(".guide .guide-item");
    if (!items.length) return;

    if (!("IntersectionObserver" in window)) {
      items.forEach(mountGuideThumb);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          mountGuideThumb(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "300px 0px" }
    );
    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  /* ============================================================
   * 10. 景观页分类锚点
   * ========================================================== */

  function initGuideAnchors() {
    var HIGHLIGHT_MS = 1800;

    function flash(element) {
      element.classList.remove("is-target");
      void element.offsetWidth;
      element.classList.add("is-target");
      window.setTimeout(function () {
        element.classList.remove("is-target");
      }, HIGHLIGHT_MS);
    }

    $$(".tag-item[data-topic]").forEach(function (tag) {
      tag.addEventListener("click", function () {
        var label = tag.textContent.trim();
        var target = document.querySelector('.guide-item[data-topic="' + tag.dataset.topic + '"]');
        if (!target) {
          toast("图鉴中暂未收录「" + label + "」");
          return;
        }
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        flash(target);
        toast("已定位到「" + label + "」");
      });
    });
  }

  /* ============================================================
   * 11. 移动端 UI
   *     - 头部搜索展开按钮
   *     - 底部标签栏（首页 / 景观 / 搜索 / 关于）
   *     - 景观推荐卡片横向滑动容器
   * ========================================================== */

  var TAB_ICONS = {
    home: '<path d="M3.6 10.6 12 3.7l8.4 6.9"/><path d="M5.9 9.6V20h12.2V9.6"/>',
    landscape: '<path d="m3.5 19 6.2-9.4 4.3 6.6 2.5-3.5L21 19z"/><circle cx="17.2" cy="6.6" r="1.9"/>',
    search: '<circle cx="11" cy="11" r="6.4"/><path d="m16 16 4.6 4.6"/>',
    about: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11.2v5.2"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>'
  };

  function tabIcon(name) {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      TAB_ICONS[name] +
      "</svg>"
    );
  }

  function wrapCardRows() {
    $$(".cards").forEach(function (section) {
      if ($(".cards-track", section)) return;
      var cards = $$(".card", section);
      if (cards.length < 2) return;

      var track = document.createElement("div");
      track.className = "cards-track";
      cards[0].before(track);
      cards.forEach(function (card) {
        track.appendChild(card);
      });
    });
  }

  function initMobileChrome() {
    var header = $(".site-header");
    if (!header) return;

    var form = $(".search-box", header);
    var searchInput = form ? $("input", form) : null;
    var toggle = null;

    if (form) {
      toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "search-toggle";
      toggle.setAttribute("aria-label", "打开全站搜索");
      toggle.setAttribute("aria-expanded", "false");
      toggle.innerHTML = tabIcon("search");
      form.after(toggle);
    }

    var root = siteRoot();
    var pathname = window.location.pathname;
    var rootPath = root.pathname;
    var relPath = pathname.indexOf(rootPath) === 0 ? pathname.slice(rootPath.length) : pathname;
    var atHome = relPath === "" || relPath === "index.html";
    var atLandscape = relPath.indexOf("landscape/") === 0 || relPath.indexOf("story/") === 0;
    var atAbout = relPath.indexOf("about/") === 0;

    function makeLink(href, label, icon, active) {
      var link = document.createElement("a");
      link.href = href;
      link.innerHTML = tabIcon(icon) + "<span>" + label + "</span>";
      if (active) link.setAttribute("aria-current", "page");
      return link;
    }

    var tabbar = document.createElement("nav");
    tabbar.className = "mobile-tabbar";
    tabbar.setAttribute("aria-label", "移动端快捷导航");
    tabbar.appendChild(makeLink(new URL("index.html", root).href, "首页", "home", atHome));
    tabbar.appendChild(makeLink(new URL("landscape/index.html", root).href, "景观", "landscape", atLandscape));

    var searchTab = document.createElement("button");
    searchTab.type = "button";
    searchTab.setAttribute("aria-label", "全站搜索");
    searchTab.setAttribute("aria-expanded", "false");
    searchTab.innerHTML = tabIcon("search") + "<span>搜索</span>";
    tabbar.appendChild(searchTab);

    tabbar.appendChild(makeLink(new URL("about/index.html", root).href, "关于", "about", atAbout));
    document.body.appendChild(tabbar);

    function setSearchOpen(open) {
      if (!toggle || !form) return;
      header.classList.toggle("is-search-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "收起全站搜索" : "打开全站搜索");
      searchTab.classList.toggle("is-active", open);
      searchTab.setAttribute("aria-expanded", String(open));
      if (open && searchInput) searchInput.focus();
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        setSearchOpen(!header.classList.contains("is-search-open"));
      });
    }

    searchTab.addEventListener("click", function () {
      setSearchOpen(!header.classList.contains("is-search-open"));
    });

    document.addEventListener("click", function (event) {
      if (!header.classList.contains("is-search-open")) return;
      if (header.contains(event.target) || tabbar.contains(event.target)) return;
      setSearchOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !header.classList.contains("is-search-open")) return;
      if (searchInput && searchInput.value) return; // 先让搜索面板处理 Esc
      setSearchOpen(false);
      if (toggle) toggle.focus();
    });

    var mobileQuery = window.matchMedia("(max-width: 768px)");
    function handleViewportChange() {
      if (!mobileQuery.matches) setSearchOpen(false);
    }
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", handleViewportChange);
    else if (mobileQuery.addListener) mobileQuery.addListener(handleViewportChange);

    wrapCardRows();
  }

  /* ============================================================
   * Logo 链接：移动端回首页，桌面端回关于页
   * ========================================================== */

  function initLogoLink() {
    var logo = $(".logo");
    if (!logo) return;

    var root = siteRoot();
    var mobileQuery = window.matchMedia("(max-width: 768px)");

    function apply() {
      var mobile = mobileQuery.matches;
      logo.setAttribute(
        "href",
        new URL(mobile ? "index.html" : "about/index.html", root).href
      );
      logo.setAttribute("aria-label", mobile ? "返回首页" : "关于我们");
    }

    apply();
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", apply);
    else if (mobileQuery.addListener) mobileQuery.addListener(apply);
  }

  /* ============================================================
   * 启动
   * ========================================================== */

  document.documentElement.classList.add("js");

  function init() {
    initLazyImages();
    initCarousels();
    initSearch();
    initLightbox();
    initReadingProgress();
    initReveal();
    initGuideThumbs();
    initGuideAnchors();
    initMobileChrome();
    initLogoLink();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
