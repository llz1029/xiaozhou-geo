/*!
 * 小洲地理 · 景观页中国地图
 * 依赖：js/china-map-data.js（省级边界数据，简化自公开行政区划数据）
 * 说明：无第三方库，原生 SVG 渲染；悬停省份或景观光点时压暗其余区域并展示介绍。
 */
(function () {
  "use strict";

  var host = document.querySelector("[data-china-map]");
  if (!host) return;

  var data = window.XIAOZHOU_CHINA_MAP;
  var canvas = host.querySelector(".map-board-canvas");
  var info = host.querySelector(".map-board-info");
  if (!data || !canvas || !info) return;

  var SVG_NS = "http://www.w3.org/2000/svg";
  var WIDTH = 1000;
  var TOTAL_WIDTH = 1172;
  var PAD = 40;
  var canHover = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  var narrowViewport = !!(window.matchMedia && window.matchMedia("(max-width: 768px)").matches);
  // 触屏或窄屏上光点按地图缩放后很小，放大命中区域保证可点按（约 44px）
  var SPOT_HIT_RADIUS = canHover && !narrowViewport ? 15 : 32;

  /* ---------- 阿尔伯斯等积圆锥投影 ---------- */
  var D2R = Math.PI / 180;
  var P1 = 25 * D2R;
  var P2 = 47 * D2R;
  var P0 = 35 * D2R;
  var L0 = 105 * D2R;
  var N = (Math.sin(P1) + Math.sin(P2)) / 2;
  var C = Math.pow(Math.cos(P1), 2) + 2 * N * Math.sin(P1);
  var RHO0 = Math.sqrt(C - 2 * N * Math.sin(P0)) / N;

  function project(lon, lat) {
    var rho = Math.sqrt(Math.max(0, C - 2 * N * Math.sin(lat * D2R))) / N;
    var theta = N * (lon * D2R - L0);
    return [rho * Math.sin(theta), RHO0 - rho * Math.cos(theta)];
  }

  /* ---------- 景观光点 ---------- */
  var SPOTS = [
    { id: "karakorum", name: "喀喇昆仑", type: "山脉", lon: 76.4, lat: 36.2, p: "新疆", dx: 11, dy: 4,
      desc: "世界屋脊的秘境，乔戈里峰与克勒青河谷的冰川在此层层排布。",
      href: "../story/karakorum/index.html" },
    { id: "quanshuigou", name: "泉水沟火山", type: "火山", lon: 81.2, lat: 35.4, p: "新疆", dx: -11, dy: 4, anchor: "end",
      desc: "亚洲最高火山，黑色熔岩台地与高原湖泊嵌在昆仑山间。",
      href: "../story/quanshuigou/index.html" },
    { id: "kunlun", name: "昆仑山", type: "山脉", lon: 94.0, lat: 35.7, p: "青海", dx: 11, dy: -4,
      desc: "西起帕米尔、东接川西，横亘五千余里的中央山脉，被称作“万山之祖”。",
      href: "../story/kunlun/index.html" },
    { id: "taklamakan", name: "环塔克拉玛干", type: "沙漠", lon: 83.6, lat: 39.8, p: "新疆", dx: 11, dy: 4,
      desc: "世界第二大流动沙漠，环沙漠铁路串起绿洲、胡杨与古城遗址。",
      href: "../story/taklamakan/index.html" },
    { id: "qiangtang", name: "羌塘", type: "高原", lon: 88.6, lat: 33.9, p: "西藏", dx: 11, dy: 4,
      desc: "平均海拔逾 4500 米的无人荒原，湖泊与藏羚羊共享漫长寂静。",
      href: "../story/qiangtang/index.html" },
    { id: "sanjiangyuan", name: "三江源", type: "湿地", lon: 96.4, lat: 34.3, p: "青海", dx: 11, dy: 4,
      desc: "长江、黄河、澜沧江发源的高原湿地，被称作“中华水塔”。",
      href: "../story/sanjiangyuan/index.html" },
    { id: "tibet", name: "西藏", type: "高原", lon: 91.0, lat: 29.6, p: "西藏", dx: 11, dy: 4,
      desc: "雪山、圣湖与雅鲁藏布大峡谷，构成雪域高原的完整答案。",
      href: "../story/tibet/index.html" },
    { id: "sichuan", name: "四川", type: "省域", lon: 103.6, lat: 30.6, p: "四川", dx: 11, dy: 4,
      desc: "从盆地到高原，九寨彩池、贡嘎冰川与竹海在同一省域并存。",
      href: "../story/sichuan/index.html" },
    { id: "huanghe", name: "黄河", type: "河流", lon: 105.7, lat: 37.6, p: "宁夏", dx: 11, dy: 4,
      desc: "从壶口瀑布到下游悬河，母亲河在黄土高原上完成蜕变。",
      href: "../story/huanghe/index.html" },
    { id: "taihang", name: "太行山", type: "山脉", lon: 113.5, lat: 36.7, p: "山西", dx: 11, dy: 4,
      desc: "华北平原的脊梁，红色嶂石岩与挂壁公路沿断裂带展开。",
      href: "../story/taihang/index.html" },
    { id: "road331", name: "331 国道", type: "国道", lon: 116.6, lat: 45.4, p: "内蒙古", dx: 11, dy: 4,
      desc: "沿北方边境横贯草原、荒漠与林海，被称为“天象之路”。",
      href: "../story/331/index.html" },
    { id: "fuyuan", name: "抚远", type: "边境", lon: 134.2, lat: 48.3, p: "黑龙江", dx: -12, dy: 4, anchor: "end",
      desc: "中国东极，黑龙江与乌苏里江在此交汇，最早迎来晨光。",
      href: "../story/fuyuan/index.html" },
    { id: "wuyuan", name: "婺源", type: "村落", lon: 117.9, lat: 29.2, p: "江西", dx: 11, dy: 14,
      desc: "白墙黛瓦的徽派村落散落在山谷溪流间，被称作中国最美乡村。",
      href: "../story/wuyuan/index.html" },
    { id: "water-town", name: "江南古镇", type: "古镇", lon: 120.6, lat: 30.8, p: "浙江", dx: 11, dy: -10,
      desc: "枕河而居的水乡，小桥、廊棚与乌篷船保存着旧日市声。",
      href: "../story/water-town/index.html" },
    { id: "karst", name: "喀斯特", type: "地貌", lon: 110.3, lat: 25.3, p: "广西", dx: 11, dy: 4,
      desc: "桂林峰林与漓江水面，构成水与岩千年博弈的经典样本。",
      href: "../story/karst/index.html" },
    { id: "danxia", name: "丹霞", type: "地貌", lon: 113.7, lat: 25.0, p: "广东", dx: 11, dy: 4,
      desc: "赤壁丹崖层层叠起，记录着亿年沉积、抬升与切割的年轮。",
      href: "../story/danxia/index.html" },
    { id: "pinglu", name: "平陆运河", type: "运河", lon: 108.7, lat: 22.3, p: "广西", dx: 11, dy: 4,
      desc: "连通西江与北部湾的西南入海新通道，正在重塑区域水系。",
      href: "../story/pinglu/index.html" }
  ];

  /* ---------- 省级行政区简介 ---------- */
  var PROVINCE_INFO = {
    "北京": "燕山与西山环抱，长城沿山脊起伏，皇家园林与胡同构成古都肌理。",
    "天津": "海河穿城入海，湿地与盐田铺展在渤海湾西岸。",
    "河北": "坝上草原连接燕山山地，长城、太行与渤海共同勾勒京畿地形。",
    "山西": "表里山河，太行与吕梁夹峙汾河谷地，黄土高原沟壑纵横。",
    "内蒙古": "从呼伦贝尔草原到阿拉善戈壁，横跨中国北方最长的生态样带。",
    "辽宁": "长白山余脉与辽河平原相接，海岸线曲折，礁石与滩涂并存。",
    "吉林": "长白山天池居于火山锥顶，林海雪原与松嫩湿地在两侧铺开。",
    "黑龙江": "大兴安岭与三江平原相接，界江蜿蜒，湿地与黑土地相伴。",
    "上海": "长江口冲积而成的平原，河口沙洲、湿地与城市天际线层层叠加。",
    "江苏": "长江与淮河下游的水网平原，湖泊密布，滩涂沿黄海延伸。",
    "浙江": "海岸线曲折，丘陵与岛屿密布，钱塘江潮与江南水乡同处一境。",
    "安徽": "黄山花岗岩峰林耸立，皖南古村落散落于山谷与溪流之间。",
    "福建": "武夷丹霞与海岸花岗岩并见，岛屿众多，山海交错。",
    "江西": "鄱阳湖吞吐五河，赣东北丘陵间散布古村与梯田。",
    "山东": "泰山拔起于华北平原，黄河在此入海，海岸与湿地相连。",
    "河南": "太行、伏牛与黄淮平原过渡，黄土与河流塑造中原大地。",
    "湖北": "长江横贯，江汉湖群密布，西部山地与东部平原分界清晰。",
    "湖南": "湘江纵贯丘陵盆地，洞庭湖承接四水，丹霞与峰林相间。",
    "广东": "丹霞赤壁与珠江三角洲并存，海岸线绵长，岛屿星罗。",
    "广西": "喀斯特峰林与峰丛沿漓江铺展，海岸与运河连接西南与海洋。",
    "海南": "热带海岛与珊瑚礁环绕，火山地貌与雨林共存于中部山地。",
    "重庆": "长江与嘉陵江交汇切割山地，峡谷、天坑与平行岭谷交错。",
    "四川": "盆地与高原相接，九寨彩池、冰川与竹海在同一省域并存。",
    "贵州": "喀斯特高原上山峰林立，溶洞、天坑与瀑布密集分布。",
    "云南": "从热带雨林到雪山冰川，垂直落差造就中国最丰富的地貌谱系。",
    "西藏": "高原湖盆与冰川雪山连绵，雅鲁藏布江切开喜马拉雅的深峡。",
    "陕西": "秦岭横亘南北，黄土高原沟壑深切，华山花岗岩孤峰突起。",
    "甘肃": "河西走廊串起绿洲与戈壁，祁连冰川为其源源供水。",
    "青海": "三江源与青海湖居于高原之上，盐湖与雅丹散布柴达木。",
    "宁夏": "黄河灌溉出塞上江南，贺兰山与腾格里沙漠东西相望。",
    "新疆": "三山夹两盆，沙漠、绿洲与雪岭云杉构成干旱区的完整样本。",
    "台湾": "中央山脉纵贯全岛，东海岸断崖与西部冲积平原相对。",
    "香港": "花岗岩海岛与深水良港相拥，山海之间的城市高度密集。",
    "澳门": "珠江口西侧的小半岛与离岛，填海成陆，海陆边界不断变化。"
  };

  var SPOT_MAP = {};
  SPOTS.forEach(function (spot) {
    SPOT_MAP[spot.id] = spot;
  });

  /* ---------- 构建投影坐标 ---------- */
  var projected = [];
  data.provinces.forEach(function (province) {
    var rings = province.r.map(function (ring) {
      var pts = [];
      var maxLat = -90;
      for (var i = 0; i < ring.length; i++) {
        pts.push(project(ring[i][0], ring[i][1]));
        if (ring[i][1] > maxLat) maxLat = ring[i][1];
      }
      return { pts: pts, maxLat: maxLat };
    });
    projected.push({ name: province.n, full: province.f, rings: rings, d: "" });
  });

  var minX = Infinity;
  var maxX = -Infinity;
  var minY = Infinity;
  var maxY = -Infinity;

  projected.forEach(function (province) {
    province.rings.forEach(function (ring) {
      if (ring.maxLat < 17.6) return; // 南海诸岛另设小图，不参与主图取景
      ring.pts.forEach(function (pt) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[1] > maxY) maxY = pt[1];
      });
    });
  });

  var scale = (WIDTH - PAD * 2) / (maxX - minX);
  var HEIGHT = Math.round((maxY - minY) * scale + PAD * 2);

  function toPx(pt) {
    return [PAD + (pt[0] - minX) * scale, PAD + (maxY - pt[1]) * scale];
  }

  function ringPath(pts) {
    var d = "";
    for (var i = 0; i < pts.length; i++) {
      var px = toPx(pts[i]);
      d += (i ? "L" : "M") + px[0].toFixed(1) + " " + px[1].toFixed(1);
    }
    return d + "Z";
  }

  projected.forEach(function (province) {
    province.d = province.rings
      .map(function (ring) {
        return ringPath(ring.pts);
      })
      .join("");
  });

  /** 用面积最大的环求多边形质心，作为省名浮标的落点 */
  function ringAreaAndCentroid(pts) {
    var area = 0;
    var cx = 0;
    var cy = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var p0 = pts[j];
      var p1 = pts[i];
      var cross = p0[0] * p1[1] - p1[0] * p0[1];
      area += cross;
      cx += (p0[0] + p1[0]) * cross;
      cy += (p0[1] + p1[1]) * cross;
    }
    area *= 0.5;
    if (!area) return null;
    return { area: Math.abs(area), x: cx / (6 * area), y: cy / (6 * area) };
  }

  var PROVINCE_BY_NAME = {};
  projected.forEach(function (province) {
    var best = null;
    province.rings.forEach(function (ring) {
      if (ring.maxLat < 17.6) return;
      var center = ringAreaAndCentroid(ring.pts.map(toPx));
      if (center && (!best || center.area > best.area)) best = center;
    });
    province.anchor = best ? [best.x, best.y] : null;
    PROVINCE_BY_NAME[province.name] = province;
  });

  var dashPath = data.dash
    .map(function (ring) {
      return ringPath(
        ring.map(function (pt) {
          return project(pt[0], pt[1]);
        })
      );
    })
    .join("");

  /* ---------- 组装 SVG ---------- */
  function el(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    if (text) node.textContent = text;
    return node;
  }

  var svg = el("svg", {
    "class": "china-map",
    viewBox: "0 0 " + TOTAL_WIDTH + " " + HEIGHT,
    role: "group",
    "aria-label": "中国景观地图：标注 " + SPOTS.length + " 处景观专题地点，悬停省份或光点可查看介绍"
  });

  /* 南海诸岛小图 */
  var insetWidth = 182;
  var insetHeight = 218;
  var insetX = TOTAL_WIDTH - insetWidth - 12;
  var insetY = HEIGHT - insetHeight - 10;

  var defs = el("defs");
  var clip = el("clipPath", { id: "sea-inset-clip" });
  clip.appendChild(el("rect", { x: insetX, y: insetY, width: insetWidth, height: insetHeight, rx: 5 }));
  defs.appendChild(clip);

  var activeFill = el("linearGradient", { id: "province-active", x1: "0", y1: "0", x2: "1", y2: "1" });
  activeFill.appendChild(el("stop", { offset: "0%", "stop-color": "#c01414" }));
  activeFill.appendChild(el("stop", { offset: "55%", "stop-color": "#8f1212" }));
  activeFill.appendChild(el("stop", { offset: "100%", "stop-color": "#6a0606" }));
  defs.appendChild(activeFill);
  svg.appendChild(defs);

  var provinceLayer = el("g", { "class": "map-provinces" });
  projected.forEach(function (province) {
    provinceLayer.appendChild(
      el("path", {
        "class": "province",
        "data-province": province.name,
        d: province.d,
        "aria-hidden": "true"
      })
    );
  });
  svg.appendChild(provinceLayer);

  var spotLayer = el("g", { "class": "map-spots" });
  SPOTS.forEach(function (spot) {
    var px = toPx(project(spot.lon, spot.lat));
    var link = el("a", {
      "class": "spot",
      "data-spot": spot.id,
      href: spot.href,
      "aria-label": spot.name + "（" + spot.type + "）：" + spot.desc + " 打开专题",
      transform: "translate(" + px[0].toFixed(1) + " " + px[1].toFixed(1) + ")"
    });
    link.appendChild(el("circle", { "class": "spot-hit", r: SPOT_HIT_RADIUS }));
    link.appendChild(el("circle", { "class": "spot-halo", r: 9 }));
    link.appendChild(el("circle", { "class": "spot-ring", r: 11 }));
    link.appendChild(el("circle", { "class": "spot-dot", r: 4.2 }));
    link.appendChild(
      el("text", {
        "class": "spot-label",
        x: spot.dx || 11,
        y: spot.dy || 4,
        "text-anchor": spot.anchor || "start"
      }, spot.name)
    );
    spotLayer.appendChild(link);
  });
  svg.appendChild(spotLayer);

  /* 南海诸岛小图：同一套路径，按经纬窗口单独取景 */
  var seaBox = [
    [105, 2.6], [125, 2.6], [105, 24], [125, 24],
    [115, 2.6], [115, 24], [105, 13.3], [125, 13.3]
  ];
  var seaMinX = Infinity, seaMaxX = -Infinity, seaMinY = Infinity, seaMaxY = -Infinity;
  seaBox.forEach(function (corner) {
    var px = toPx(project(corner[0], corner[1]));
    if (px[0] < seaMinX) seaMinX = px[0];
    if (px[0] > seaMaxX) seaMaxX = px[0];
    if (px[1] < seaMinY) seaMinY = px[1];
    if (px[1] > seaMaxY) seaMaxY = px[1];
  });
  var seaScale = Math.min(
    (insetWidth - 18) / (seaMaxX - seaMinX),
    (insetHeight - 18) / (seaMaxY - seaMinY)
  );

  var inset = el("g", { "class": "map-inset" });
  inset.appendChild(
    el("rect", {
      x: insetX,
      y: insetY,
      width: insetWidth,
      height: insetHeight,
      rx: 5,
      "class": "inset-bg"
    })
  );
  var insetInner = el("g", {
    transform:
      "translate(" +
      (insetX + insetWidth / 2 - ((seaMinX + seaMaxX) / 2) * seaScale) +
      " " +
      (insetY + insetHeight / 2 - ((seaMinY + seaMaxY) / 2) * seaScale) +
      ") scale(" +
      seaScale +
      ")"
  });
  var insetClipGroup = el("g", { "clip-path": "url(#sea-inset-clip)" });
  var insetProvinces = el("g", { "class": "inset-provinces" });
  projected.forEach(function (province) {
    insetProvinces.appendChild(el("path", { "class": "province", d: province.d }));
  });
  insetInner.appendChild(insetProvinces);
  insetInner.appendChild(el("path", { "class": "sea-line", d: dashPath }));
  insetClipGroup.appendChild(insetInner);
  inset.appendChild(insetClipGroup);
  inset.appendChild(
    el("text", {
      x: insetX + insetWidth / 2,
      y: insetY + insetHeight - 7,
      "class": "inset-label",
      "text-anchor": "middle"
    }, "南海诸岛")
  );
  svg.appendChild(inset);

  /* 省名浮标：悬停省份时在该省质心处显示名称 */
  var provinceTag = el("g", { "class": "province-tag", "aria-hidden": "true" });
  var tagRect = el("rect", { rx: 4, height: 23, y: -11.5 });
  var tagText = el("text", { y: 4.5, "text-anchor": "middle" });
  provinceTag.appendChild(tagRect);
  provinceTag.appendChild(tagText);
  svg.appendChild(provinceTag);

  canvas.insertBefore(svg, canvas.firstChild);

  // 窄屏地图超出容器宽度：默认横向居中，兼顾东西部景观
  if (narrowViewport && canvas.scrollWidth > canvas.clientWidth) {
    window.requestAnimationFrame(function () {
      canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
    });
  }

  /* ---------- 交互 ---------- */
  var infoEyebrow = info.querySelector(".map-info-eyebrow");
  var infoTitle = info.querySelector(".map-info-title");
  var infoText = info.querySelector(".map-info-text");
  var infoLink = info.querySelector(".map-info-link");

  // 触屏设备的提示文案：强调轻点与左右滑动
  if (!canHover) {
    var infoCount = info.querySelector(".map-info-count");
    if (infoCount) infoCount.textContent = "左右滑动查看地图 · 轻点光点进入专题";
    var lead = document.querySelector(".map-section .section-lead");
    if (lead) {
      lead.textContent =
        "一张完整的中国地图，标注了站内 " + SPOTS.length +
        " 处景观专题的地点。轻点光点可直接进入专题，轻点省份可在下方查看介绍；地图支持左右滑动。";
    }
    var more = document.querySelector(".map-section .section-more");
    if (more) more.textContent = "滑动 / 轻点查看";
  }

  function defaultInfo() {
    infoEyebrow.textContent = "景观导览";
    if (canHover) {
      infoTitle.textContent = "悬停地图，探索中国景观";
      infoText.textContent =
        "将鼠标移到地图上的光点或省份上（触屏可点按），其余区域会自动淡出，只留下所指之处的介绍；点击光点可进入对应专题。";
    } else {
      infoTitle.textContent = "轻触地图，探索中国景观";
      infoText.textContent =
        "轻点光点可直接进入对应专题；轻点省份，下方会显示该省区的地貌介绍。地图可左右滑动，查看完整范围。";
    }
    infoLink.hidden = true;
    infoLink.removeAttribute("href");
  }

  function setInfo(eyebrow, title, text, link) {
    infoEyebrow.textContent = eyebrow;
    infoTitle.textContent = title;
    infoText.textContent = text;
    if (link) {
      infoLink.hidden = false;
      infoLink.href = link.href;
      infoLink.textContent = link.label;
    } else {
      infoLink.hidden = true;
      infoLink.removeAttribute("href");
    }
    // 轻量刷新动画，提示面板内容已随悬停位置更新
    info.classList.remove("is-updated");
    void info.offsetWidth;
    info.classList.add("is-updated");
  }

  var provinceEls = Array.prototype.slice.call(svg.querySelectorAll(".map-provinces .province"));
  var spotEls = Array.prototype.slice.call(svg.querySelectorAll(".map-spots .spot"));
  var activeKey = "";

  function clearState() {
    provinceEls.forEach(function (node) {
      node.classList.remove("is-active", "is-dim");
    });
    spotEls.forEach(function (node) {
      node.classList.remove("is-active", "is-dim");
    });
  }

  function focusProvince(name, full) {
    if (activeKey === "p:" + name) return;
    activeKey = "p:" + name;
    clearState();
    provinceEls.forEach(function (node) {
      var active = node.getAttribute("data-province") === name;
      node.classList.toggle("is-active", active);
      node.classList.toggle("is-dim", !active);
    });
    spotEls.forEach(function (node) {
      var spot = SPOT_MAP[node.getAttribute("data-spot")];
      var active = !!spot && spot.p === name;
      node.classList.toggle("is-active", active);
      node.classList.toggle("is-dim", !active);
    });

    var meta = PROVINCE_BY_NAME[name];
    if (meta && meta.anchor) {
      var width = Math.max(34, name.length * 13.5 + 20);
      tagText.textContent = name;
      tagRect.setAttribute("x", -width / 2);
      tagRect.setAttribute("width", width);
      provinceTag.setAttribute(
        "transform",
        "translate(" + meta.anchor[0].toFixed(1) + " " + meta.anchor[1].toFixed(1) + ")"
      );
      provinceTag.classList.add("is-on");
    } else {
      provinceTag.classList.remove("is-on");
    }

    setInfo("省级行政区", full || name, PROVINCE_INFO[name] || "暂无该省区的地貌说明。", null);
  }

  function focusSpot(id) {
    var spot = SPOT_MAP[id];
    if (!spot || activeKey === "s:" + id) return;
    activeKey = "s:" + id;
    provinceTag.classList.remove("is-on");
    clearState();
    provinceEls.forEach(function (node) {
      var active = node.getAttribute("data-province") === spot.p;
      node.classList.toggle("is-active", active);
      node.classList.toggle("is-dim", !active);
    });
    spotEls.forEach(function (node) {
      var active = node.getAttribute("data-spot") === id;
      node.classList.toggle("is-active", active);
      node.classList.toggle("is-dim", !active);
    });
    setInfo("景观专题 · " + spot.type, spot.name, spot.desc, {
      href: spot.href,
      label: "阅读《" + spot.name + "》专题 →"
    });
  }

  function resetAll() {
    activeKey = "";
    provinceTag.classList.remove("is-on");
    clearState();
    defaultInfo();
  }

  var resetTimer = 0;

  /** 取消待执行的复位（指针移回地图或信息面板时） */
  function cancelReset() {
    if (resetTimer) {
      clearTimeout(resetTimer);
      resetTimer = 0;
    }
  }

  /** 离开地图或移到地图空白处后快速复位；短暂缓冲用于把指针移到信息面板点击「阅读专题」 */
  function scheduleReset(delay) {
    cancelReset();
    resetTimer = window.setTimeout(function () {
      resetTimer = 0;
      resetAll();
    }, typeof delay === "number" ? delay : 160);
  }

  if (canHover) {
    svg.addEventListener("pointerover", function (event) {
      cancelReset();
      var spot = event.target.closest ? event.target.closest(".spot") : null;
      if (spot) {
        focusSpot(spot.getAttribute("data-spot"));
        return;
      }
      var province = event.target.closest ? event.target.closest(".map-provinces .province") : null;
      if (province) {
        focusProvince(province.getAttribute("data-province"));
        return;
      }
      // 移到海洋、国界外或南海诸岛小图等黑色空白区域：快速恢复原状
      scheduleReset(90);
    });

    // 指针离开地图区域立即排队复位，不再等到离开整块卡片
    svg.addEventListener("pointerleave", scheduleReset);
    info.addEventListener("pointerenter", cancelReset);
    info.addEventListener("pointerleave", scheduleReset);
    host.addEventListener("pointerleave", function () {
      cancelReset();
      resetAll();
    });
  } else {
    svg.addEventListener("click", function (event) {
      var spot = event.target.closest ? event.target.closest(".spot") : null;
      if (spot) return; // 触屏点击光点直接进入专题
      var province = event.target.closest ? event.target.closest(".map-provinces .province") : null;
      if (province) {
        focusProvince(province.getAttribute("data-province"));
        // 介绍面板在地图下方，轻点省份后滚动到面板
        window.setTimeout(function () {
          var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          info.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
        }, 80);
      } else {
        resetAll();
      }
    });
  }

  spotEls.forEach(function (node) {
    var id = node.getAttribute("data-spot");
    node.addEventListener("focus", function () {
      cancelReset();
      focusSpot(id);
    });
    node.addEventListener("blur", function (event) {
      var next = event.relatedTarget;
      if (next && next.closest && next.closest(".spot")) return;
      resetAll();
    });
  });

  defaultInfo();
})();
