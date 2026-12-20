# adong07-christmas

一个可以叫上朋友一起逛的圣诞小屋网页：第一人称视角，横屏全屏体验最佳，夜空里有极光和月亮。

在线体验：https://adong07-christmas.onrender.com

> 右上角点击全屏，沉浸感更佳；叫上好朋友一起过圣诞吧！作者的服务器预算正在过冬，偶尔慢半拍，还请温柔包容～

## 本地运行

需要 Node.js 22 或更高版本，无第三方依赖：

```bash
npm start
# 等价于 node server.js
```

## 结构

- `index.html` — 圣诞小屋场景页面
- `server.js` — 静态文件与联机后端服务入口
- `public/`、`backend/` — 页面资源与后端代码
- `render.yaml` — Render 部署配置（free plan，`node server.js` 启动）

部署在 Render 免费档上，闲置时会休眠，首次打开可能需要等一会儿唤醒。
