<div align="center">

# PlotSnap

**纯本地科研与工程曲线图像素级逆向提数 & 出版级代码复刻工作台**

*专为硬件工程师（芯片 Datasheet 效率 / I-V / 波特图曲线）与科研人员（论文实验图表逆向提数）打造：原生精准支持对数坐标、纯本地 CIELAB 感知色差抗网格追踪、一键生成可运行 Python / MATLAB 复刻脚本与嵌入式 C 查表数组（LUT），100% 浏览器本地计算、零数据上传。*

[在线体验 Live Demo](https://lentee3104.github.io/PlotSnap/) · [English Documentation](./README.md) · [反馈问题](https://github.com/lentee3104/PlotSnap/issues)

[![Deploy to GitHub Pages](https://github.com/lentee3104/PlotSnap/actions/workflows/deploy.yml/badge.svg)](https://github.com/lentee3104/PlotSnap/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](https://www.typescriptlang.org/)
[![Privacy](https://img.shields.io/badge/隐私安全-纯本地零上传-10b981.svg)](#核心特性)

</div>

---

## 核心特性

### 1. 零门槛高清内置样例 + 丝滑画布引擎
- **内置 2 张程序化高清渲染的样例图**（零外链失效风险，打开即体验）：
  - **硬件 Datasheet 样例**：同步降压 Buck 转换器效率 vs. 负载电流（**半对数 X 轴 `0.01 A – 10 A`** 含典型对数次网格线，线性 Y 轴 `60% – 100%`，3 条不同输入电压彩色曲线）。
  - **科研论文样例**：多系列实验表征动力学对比图（线性双轴，含交叉彩色曲线与虚线网格）。
- 支持 **`Ctrl+V` 直接粘贴剪贴板截图**、拖拽或选择上传 PNG / JPG / WebP；画布支持以光标为中心无级缩放、空格 / 中键拖拽平移与一键适应视口。

### 2. 亚像素级标定引擎（Linear & Log10 + 2D 倾斜补偿）
- **4 点标定（`X1`、`X2`、`Y1`、`Y2`）**：自动浮现 **10× 实时像素级十字放大镜（Loupe）**，支持方向键 `±0.5 px` 微调（按住 `Shift` 为 `±5 px`）。
- **独立 Linear / Log10 轴映射**：对数模式下严格校验标定值 `> 0` 并给出清晰双语错误提示。
- **2D 广义仿射基变换（倾斜/旋转补偿）**：不同于简陋的轴对齐线性插值，能精确补偿轻微倾斜或剪切变形的扫描件与截图，并实时诊断图像倾斜角与坐标轴正交误差（`Δ⊥`）。

### 3. 本地计算机视觉自动提数（CIELAB ΔE 抗网格追踪）
- **CIELAB（CIEDE2000 `ΔE`）感知色差分割**：点击曲线即可自动采样核心色素并在感知色空间提取曲线，结合彩度滤波，天然免疫灰/黑色网格线与抗锯齿边缘干扰。
- **ROI 框选 + 排除掩码画笔/橡皮擦**：一键框定有效数据区，随手涂抹屏蔽图例、文字标注与干扰色块。
- **稳健提数与后处理**：列方向加权亚像素质心 + 种子引导/动态规划脊线追踪 + 去趋势抗交叉跳变过滤 + 可选高斯平滑 + **Linear / Log10 均匀重采样**。
- 支持多数据系列管理、手动增点/拖拽改点/框选删点、原图半透明叠加对齐核验以及右侧实时交互式还原曲线预览。

### 4. 出版级 & 嵌入式工程级一键导出
- **CSV / JSON**：支持分列成对与对齐共享 X 网格、自定义小数位数与科学计数法；JSON 附带完整标定锚点与仿射误差诊断元数据。
- **Python (`matplotlib`) 复刻脚本**：内置可直接执行的完整数组与绘图代码，自动匹配 `xscale("log")` / `yscale("log")`，提供 **IEEE 单栏 / Nature 极简 / Datasheet 工程风** 3 套出版级模板（含 300 DPI PDF / SVG / PNG 保存语句）。
- **MATLAB 复刻脚本**：自动根据坐标轴类型选用 `plot` / `semilogx` / `semilogy` / `loglog` 并附带矢量 PDF 导出代码。
- **嵌入式 C LUT 查表数组**：一键生成严格升序的 `const float[]` / `const double[]` 查表数组与边界钳位 `O(log N)` 二分线性插值函数，可直接粘贴至 MCU 固件使用。

---

## 常用快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `V` / `空格 + 拖拽` | 平移与检视画布 |
| `C` | 4 点坐标轴标定工具 |
| `R` | ROI 区域框选工具 |
| `I` | CIELAB 取色自动追踪 |
| `B` / `E` | 排除掩码画笔 / 橡皮擦 |
| `A` / `D` | 手动增改点 / 删除数据点 |
| `方向键` | 选中锚点或数据点 `±0.5 px` 微调（`Shift`: `±5 px`） |
| `滚轮` / `F` / `1` | 光标中心缩放 / 适应视口 / 100% 缩放 |
| `Ctrl + V` | 直接粘贴剪贴板截图 |

---

## 核心模块与精度验证

算法内核与 React 交互层严格解耦，并通过 Vitest 单元测试与合成真值端到端精度基准验证：

- `src/core/calibration.ts`：Linear / Log10 正反变换闭环误差 `< 1e-9`；`3°` 旋转坐标系与剪切畸变仿射恢复误差 `< 1e-9`。
- `src/core/colorSpace.ts`：严格实现 sRGB ↔ CIELAB 与 Sharma-Wu-Dalal (2005) CIEDE2000，精准区分彩色曲线与各灰度网格线。
- `src/core/curveExtractor.ts`：在密集对数次网格线的 Buck 曲线与 `3°` 倾斜交叉多曲线合成基准上，端到端提取归一化均方根误差 **NRMSE `< 1%`**。
- `src/core/exporters.ts`：覆盖 CSV、JSON、Python 出版模板、MATLAB 四种坐标命令自动选择及 C99 LUT 标识符清洗与边界校验。

---

## 本地开发

```bash
# 克隆仓库
git clone https://github.com/lentee3104/PlotSnap.git
cd PlotSnap

# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 运行数学与算法单元测试
npm test

# 类型检查与生产构建
npx tsc --noEmit
npm run build
```

---

## 开源协议

基于 [MIT License](./LICENSE) 开源 © 2026 `lentee3104`。
