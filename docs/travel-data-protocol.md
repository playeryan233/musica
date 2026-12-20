# 旅行导览数据协议

## 目的

旅行导览运行时只读取 `public/travel/index.json`。地点、景点、美食和来源信息都由这个清单提供，页面代码不再维护地点硬编码。数据文件可以由网络资料整理流程定期替换，前端会在进入首页时读取最新版本，并每五分钟刷新一次。

## 文件格式

文件使用 UTF-8 编码的 JSON。顶层结构如下。

```json
{
  "schemaVersion": 2,
  "catalogId": "travel-guide",
  "generatedAt": "2026-12-20T09:27:01Z",
  "sourceDocument": {
    "name": "旅游地点输出协议·景点美食版",
    "checkedAt": "2024"
  },
  "places": []
}
```

`schemaVersion` 是必填数字。当前版本是 `2`。读取器暂时兼容版本 `1`，新文件应使用版本 `2`。

`catalogId` 用于区分不同地点清单。`generatedAt` 是清单生成时间，建议使用 ISO 8601 格式。`sourceDocument` 记录生成这份清单所依据的文档名称、版本或核验时间。

## 地点字段

每个 `places` 条目至少包含以下字段。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | 字符串 | 稳定的 URL 安全标识，发布后不要因为改名而改变 |
| `name` | 字符串 | 中文名称 |
| `english` | 字符串 | 英文或当地通用名称 |
| `country` | 字符串 | 国家或地区 |
| `region` | 字符串 | 省份、州或地理区域 |
| `province` | 字符串 | 可选的省级行政区 |
| `lat`、`lon` | 数字 | WGS84 坐标，纬度范围为 -90 到 90，经度范围为 -180 到 180 |
| `timezone` | 字符串 | IANA 时区名称 |
| `accent` | 字符串 | 页面使用的 CSS 颜色 |
| `summary` | 字符串 | 面向用户的短介绍 |
| `tags` | 字符串数组 | 用于列表摘要的主题标签 |
| `bestSeason` | 字符串 | 建议季节 |
| `recommendedDays` | 两个数字的数组 | 建议停留天数的最小值和最大值 |
| `budget` | `low`、`medium` 或 `high` | 预算等级 |
| `highlights` | 非空字符串数组 | 简短亮点，兼容旧页面 |
| `source` | 字符串 | 页面显示的主要来源名称 |
| `updatedAt` | 字符串 | 地点内容更新或核验时间 |
| `published` | 布尔值 | `false` 的条目会保留在文件中，但不会展示 |

推荐同时提供 `selectionReason`、`heatEvidence`、`statisticsYear`、`sourceLinks` 和 `checkedAt`，用于保留网络资料中的筛选依据。来源对象包含 `name`，有公开链接时再填写 `url`，并可用 `checkedAt` 记录核验时间。

## 景点和美食

`attractions` 是景点数组。每个景点包含 `name`、`category`、`reason` 和非空 `sources`。`alias`、`durationMinutes` 和 `seasonNote` 可选。

`foods` 是美食数组。每条美食包含 `name` 和非空 `sources`。`localName`、`taste`、`representativeFor`、`area` 和 `note` 可选。

景点和美食的来源应能回溯到输出文档中的官方来源或独立核验入口。预约、开放时间、船班、签证、价格和安全信息必须写入 `seasonNote` 或 `note`，并附核验时间。

## 实用说明

`practical` 可包含 `transport`、`bestSeason`、`culturalNotes`、`dataLimitations` 和 `confidence`。`confidence` 只能使用 `high`、`medium` 或 `low`。

## 更新方式

数据维护者只需要生成新的 `public/travel/index.json` 并保持文件路径不变。不要把地点数据复制到 TypeScript 文件中。发布静态文件时，`/travel/index.json` 使用 `no-store` 缓存策略，避免浏览器继续使用旧清单。

读取器会检查版本、坐标、预算、重复 ID、来源、景点和美食字段。校验失败时页面不展示不完整数据，并在地点详情页显示错误状态。新增字段可以先作为可选字段加入协议，破坏现有字段含义时必须提升 `schemaVersion`。
