# 天气预报

一个纯前端的天气预订单页网站：原生 HTML / CSS / JavaScript（ES Modules），**零构建、零依赖、无需 API Key**，可直接托管在 GitHub Pages 等静态平台。

## 功能

- 打开页面自动定位并展示当前位置天气；定位失败时降级到上次城市或默认城市
- 城市搜索（中文 / 拼音 / 英文），支持键盘上下选择与回车确认
- 当前天气：温度、体感、天气现象、今日高低温、降水概率、湿度、风、气压、能见度、紫外线、日出日落
- 未来 24 小时逐小时预报（横向滚动）
- 未来 7 天预报（含温度区间条）
- °C / °F 切换，偏好保存在本地
- 天气主题随天气现象与昼夜变化
- 10 分钟数据缓存：优先渲染缓存，后台刷新；请求失败时展示缓存并提示
- 手动刷新按钮，可随时重新拉取当前城市天气
- 响应式布局、键盘可操作、尊重 `prefers-reduced-motion`

## 本地运行

项目使用 ES Modules，需要通过 HTTP 访问（直接双击 `index.html` 会因浏览器限制无法加载模块）：

```bash
# 任选一种
python -m http.server 8000
npx serve .
```

然后打开 <http://localhost:8000>。

> 浏览器定位仅在 `localhost` 或 HTTPS 下可用。

## 数据来源

| 用途 | 服务 | 说明 |
| --- | --- | --- |
| 天气与预报 | [Open-Meteo](https://open-meteo.com/) | 免费、无需 Key、支持 CORS 与中文地理编码；免费额度限非商业用途 |
| 城市搜索 | [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | 与天气服务同源 |
| 逆地理编码 | [BigDataCloud](https://www.bigdatacloud.com/) | 将定位坐标换为城市名；失败时显示“当前位置” |

所有请求均由浏览器直接发起，仓库中不包含任何密钥。若将来改用需要 Key 的服务，请勿将 Key 明文提交到公开仓库。

## 项目结构

```
index.html              页面骨架
styles.css              样式、主题变量与响应式
js/app.js               入口、状态与事件
js/api.js               请求、缓存、定位与降级
js/ui.js                渲染层（统一使用 textContent 写入外部文本）
js/weather-codes.js     WMO 天气代码 → 中文 / 图标 / 主题
js/icons.js             内联 SVG 图标
assets/favicon.svg      站点图标
docs/weather-requirements.md  需求分析
```

## 降级与隐私

- 定位仅在用户授权后获取，存储的坐标四舍五入到约 1 km 精度。
- 定位被拒绝：展示默认城市（北京），并提示可搜索其他城市。
- 接口失败：有缓存时展示缓存并标注，无缓存时显示错误卡片与重试按钮。
- 接口返回的文本一律通过 `textContent` 渲染，不拼接 `innerHTML`。

## 需求文档

见 [docs/weather-requirements.md](docs/weather-requirements.md)。
