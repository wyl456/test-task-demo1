# Wang — AI 字幕分析与素材匹配平台

视频制作轻量化平台 —— 上传口播视频/音频或粘贴字幕文本，AI 自动进行语义分段并智能匹配素材库中的图片/视频素材。

## 功能概览

### 核心流程

```
内容输入 → 语音识别/文本解析 → 语义分段 → 智能素材匹配 → 人工调整 → 结果保存
```

### 具体功能

1. **内容输入**：上传视频/音频文件（自动语音识别）或直接粘贴字幕文本
2. **字幕整理**：AI 语义分段 + 关键词提取 + 可拖拽排序 + 文本编辑
3. **素材库**：上传/搜索/标签管理素材，预置 10 个演示素材
4. **智能匹配**：为每个片段推荐 ≥3 个候选素材，展示可解释的匹配理由
5. **人工调整**：手动替换素材、调整片段顺序，结果持久化保存

## 快速开始

### 环境要求

- Node.js 18+
- npm 9+

### 安装步骤

```bash
# 1. 克隆项目
cd subtitle-match-platform

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env，填入 API Key（见下方说明）

# 4. 初始化数据库
npx prisma db push

# 5. 填充演示数据（10 个素材）
npm run db:seed

# 6. 启动开发服务器
npm run dev
```

访问 http://localhost:3000

### API Key 配置

编辑 `.env` 文件：

```env
# Claude API（用于语义分段、关键词提取、匹配解释）
ANTHROPIC_API_KEY=sk-ant-xxx

# OpenAI API（用于语音识别 Whisper + Embedding 向量）
OPENAI_API_KEY=sk-xxx
```

**无 API Key 也能运行**：系统内置了完整的降级方案：
- 语音识别不可用 → 使用「粘贴字幕文本」入口
- Claude 不可用 → 规则分词 + 关键词匹配
- Embedding 不可用 → 关键词 + 主题规则匹配

## 匹配策略说明

### 三层混合匹配 + 降级

| 层级 | 方法 | 说明 | 优点 | 缺点 |
|------|------|------|------|------|
| **Tier 1** | Embedding + LLM 重排序 | 向量语义相似度初筛 Top-5，Claude 重排序并生成可读解释 | 语义理解准确、解释质量高 | 依赖 API、延迟较高 |
| **Tier 2** | 关键词重叠匹配 | 子串匹配 + TF-IDF 风格打分，展示命中关键词 | 快速、稳定、可解释 | 无法理解语义 |
| **Tier 3** | 主题规则映射 | 片段主题 → 素材标签的确定性映射 | 零依赖、永不过载 | 匹配粒度粗 |

**选择原因**：语音识别和 LLM 服务可能因网络/配额/费用等原因不可用。三层降级确保系统在任何情况下都能提供有意义的匹配结果，不会因为外部服务故障而导致平台不可用。

### 匹配理由示例

- **Tier 1 (LLM)**：「该片段讲述登山体验，素材展示了雄伟的山峰景观，主题高度契合」
- **Tier 2 (Keyword)**：「关键词匹配: 登山、户外、风景」
- **Tier 3 (Rule)**：「主题匹配: 该片段主题为"自然"，素材标签包含 自然、风景」

## 技术架构

| 层 | 技术 |
|------|------|
| 框架 | Next.js 14 App Router + TypeScript |
| UI | Tailwind CSS + shadcn/ui |
| 拖拽 | @dnd-kit/core + @dnd-kit/sortable |
| 数据库 | SQLite + Prisma ORM |
| 任务管理 | 内存队列 + SSE 推送 |
| AI | Claude API + OpenAI Whisper + text-embedding-3-small |
| 文件存储 | 本地文件系统 |

## 项目结构

```
├── app/
│   ├── api/                  # API Routes（全部在服务端，保护 API Key）
│   │   ├── tasks/            # 任务创建、状态查询、重试、SSE
│   │   ├── subtitles/        # 字幕查询、片段更新
│   │   ├── materials/        # 素材 CRUD + 搜索
│   │   └── match/            # 批量匹配、人工替换
│   ├── components/           # React 组件
│   │   ├── ui/               # shadcn/ui 基础组件
│   │   ├── upload/           # 上传 + 文本粘贴 + 进度
│   │   ├── subtitle/         # 片段编辑器 + 拖拽排序
│   │   ├── material/         # 素材网格 + 搜索 + 上传
│   │   └── match/            # 候选素材 + 匹配理由
│   └── hooks/                # useSSE, useTask
├── lib/
│   ├── ai/                   # AI 服务封装
│   │   ├── client.ts         # Claude/OpenAI 客户端工厂
│   │   ├── asr.ts            # Whisper 语音识别
│   │   ├── segmenter.ts      # LLM 语义分段 + 降级
│   │   ├── matcher.ts        # 三层混合匹配引擎
│   │   ├── tagger.ts         # 素材自动标签
│   │   ├── embedding.ts      # Embedding + 余弦相似度
│   │   └── audit.ts          # AI 调用审计日志
│   ├── db.ts                 # Prisma 客户端
│   ├── task-manager.ts       # 异步任务队列 + SSE
│   ├── utils.ts              # 客户端工具函数
│   └── server-utils.ts       # 服务端工具函数
└── prisma/
    └── schema.prisma         # 6 个数据模型
```

## 数据库模型

- **Task** — 异步任务（ASR/SEGMENT/MATCH/PREVIEW）
- **Subtitle** — 字幕（与 Task 一对一）
- **SubtitleSegment** — 字幕片段（关键词、主题、选中素材）
- **Material** — 素材（标签、关键词、Embedding 向量）
- **MatchResult** — 匹配结果（得分、理由、是否被选中）
- **AiAuditLog** — AI 调用审计（模型、延迟、Token、成功/失败）

## 降级策略

- **AI 服务不可用**：系统自动降级，Tier 1→Tier 2→Tier 3
- **语音识别不可用**：引导用户使用「粘贴字幕文本」
- **Embedding 不可用**：自动退回到关键词匹配
- **任务失败**：显示详细错误信息 + 一键重试
- **重复上传**：文件 Hash 去重，直接返回已有结果

## 面试验收核对表

- [ ] 上传一段新的口播音频/视频/字幕文本
- [ ] 查看任务状态和字幕生成/解析结果
- [ ] 检查字幕语义分段是否合理
- [ ] 检查每个片段推荐的素材和匹配理由
- [ ] 搜索关键词并人工替换素材
- [ ] 刷新页面确认数据持久化
- [ ] 模拟 AI 服务失败 → 查看错误提示和重试

## License

MIT
