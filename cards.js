/**
 * 首頁卡片設定檔（未來擴充只需要在這裡新增或修改卡片）
 *
 * 欄位說明：
 * - id: 唯一識別碼
 * - title: 卡片標題
 * - description: 卡片簡短說明
 * - category: 分類名稱（上方篩選標籤會自動產生）
 * - icon: 圖示名稱（radio | sparkles | rocket | book | workflow | flask | bookmark | code）
 * - accent: 卡片強調色（blue | violet | emerald | cyan | amber | rose）
 * - status: 狀態（"active" 已啟用 | "wip" 開發中 | "planned" 預留擴充）
 * - href: 內頁連結（例如 "./pages/ai-tools/"；尚未建立內頁可保留 ""）
 * - tags: 關鍵字標籤（選填）
 */
window.HUB_CARDS = [
  {
    id: "morse-trainer",
    title: "莫爾斯電碼訓練卡 Pro",
    description: "擬真黑金 PCB 摩爾斯電碼練習器，支援即時 CW 蜂鳴聲、LED 路徑發光、錄音回放與文字發報。",
    category: "工具",
    icon: "radio",
    accent: "amber",
    status: "active",
    href: "./pages/morse-trainer/",
    tags: ["CW", "LED", "音效", "PCB"]
  },
  {
    id: "ai-tools",
    title: "AI 工具集",
    description: "整合常用的 Gemini 提示詞範本、文字處理與日常輔助小工具。",
    category: "工具",
    icon: "sparkles",
    accent: "blue",
    status: "planned",
    href: "",
    tags: ["Gemini", "Prompt"]
  },
  {
    id: "projects",
    title: "專案展示",
    description: "集中管理各個互動網頁、小程式與獨立功能模組的入口。",
    category: "專案",
    icon: "rocket",
    accent: "violet",
    status: "planned",
    href: "",
    tags: ["Web", "模組"]
  },
  {
    id: "notes",
    title: "知識與筆記",
    description: "記錄開發心得、技術文件、學習整理與常用指令速查表。",
    category: "筆記",
    icon: "book",
    accent: "emerald",
    status: "planned",
    href: "",
    tags: ["文件", "知識庫"]
  },
  {
    id: "automation",
    title: "自動化流程",
    description: "放置排程任務、API 串接工具與日常重複作業的自動化腳本。",
    category: "工具",
    icon: "workflow",
    accent: "cyan",
    status: "planned",
    href: "",
    tags: ["Workflow", "腳本"]
  },
  {
    id: "lab",
    title: "實驗室",
    description: "測試新點子、介面原型（Prototype）與各種實驗性功能。",
    category: "實驗",
    icon: "flask",
    accent: "amber",
    status: "planned",
    href: "",
    tags: ["Prototype", "測試"]
  },
  {
    id: "resources",
    title: "常用資源",
    description: "收藏高頻使用的外部服務、官方文件與設計開發參考網站。",
    category: "資源",
    icon: "bookmark",
    accent: "rose",
    status: "planned",
    href: "",
    tags: ["書籤", "參考"]
  }
];
