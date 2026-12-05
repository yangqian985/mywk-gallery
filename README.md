# 阳前 · YANG QIAN 个人视觉作品展厅（OJO 正式版）— 上新说明

成品可直接部署目录：`prototype/dist/`（包含 `index.html`、`works.html`、`work-detail.html`、`about.html` 与 `exhibits/`）。

## 以后新增作品（免重编译，只需改 1 个 JSON）

1. 把新作品文件放进 `prototype/dist/exhibits/02-作品名/`（同时也同步一份到根目录 `exhibits/` 备份）；
2. 打开 `prototype/dist/exhibits/works.json`，新增一条对象即可立即在「Works 作品导览」中自动出现：

```json
{
  "id": "work-02",
  "number": "NO.02",
  "title": "作品中文名",
  "titleEn": "ENGLISH TITLE",
  "category": "平面与 Zine",
  "medium": "海报 / 独立出版",
  "year": "2026",
  "coverImage": "./exhibits/02-xxx/cover.jpg",
  "fullImage": "./exhibits/02-xxx/cover.jpg",
  "interactiveUrl": "./exhibits/02-xxx/index.html",
  "conceptText": [
    "第一段创作说明。",
    "第二段媒介与构思说明。"
  ]
}
```

- `category` 支持 4 个展区：`动态海报`、`平面与 Zine`、`品牌与 VI`、`交互实验`。
- 静态海报/画册作品直接省略 `interactiveUrl`，详情页自动以高清原画 + 全屏灯箱呈现；动态交互作品填上 `interactiveUrl`，详情页默认直接在 64% 左侧主展台运行实时交互并支持全屏沉浸体验。
- 单品直达链接格式：`https://www.mywk.asia/work-detail.html?workId=freedom`。
