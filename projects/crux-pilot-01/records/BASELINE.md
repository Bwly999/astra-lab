# CRUX · 开发集基线实测

8 份简报 · 9 页 · 312/312 可见字段 · 8 份通过编辑探针。
本次完整提交逐题总耗时 12.879 秒，其中编排 1.868 秒，导出及去字对照 9.482 秒。该时间受共享机器负载影响。
两次独立入口调用的场景、标准化 PPTX 和每页 PNG 的 SHA-256 完全一致。PDF 元数据不参与字节判等。真实性限于本环境的 LibreOffice 和 python-pptx 编辑复测，未使用微软桌面 PowerPoint。

[离线预览](index.html) · [合并 PDF](BASELINE_PREVIEW.pdf) · [复现记录](baseline-dev/reproduction.json) · [冻结清单](preregistration.json)

|源题及原生 PPTX|页|可见字段|最小字号|编排秒|全程秒|证据|
|--|--:|--:|--:|--:|--:|--|
|[01_quay](baseline-dev/02/01_quay/brief.pptx)|1|32/32|11.5|0.2196|1.5483|[PNG](baseline-dev/02/01_quay/page-1.png) · [记录](baseline-dev/02/01_quay/metrics.json)|
|[02_trial](baseline-dev/02/02_trial/brief.pptx)|1|24/24|11.5|0.2195|1.7023|[PNG](baseline-dev/02/02_trial/page-1.png) · [记录](baseline-dev/02/02_trial/metrics.json)|
|[03_water](baseline-dev/02/03_water/brief.pptx)|1|40/40|11.5|0.2192|1.4068|[PNG](baseline-dev/02/03_water/page-1.png) · [记录](baseline-dev/02/03_water/metrics.json)|
|[04_coldchain](baseline-dev/02/04_coldchain/brief.pptx)|1|28/28|11.5|0.3226|1.6491|[PNG](baseline-dev/02/04_coldchain/page-1.png) · [记录](baseline-dev/02/04_coldchain/metrics.json)|
|[05_incident](baseline-dev/02/05_incident/brief.pptx)|1|42/42|11.5|0.2725|1.7401|[PNG](baseline-dev/02/05_incident/page-1.png) · [记录](baseline-dev/02/05_incident/metrics.json)|
|[06_grants](baseline-dev/02/06_grants/brief.pptx)|1|34/34|11.5|0.2212|1.5394|[PNG](baseline-dev/02/06_grants/page-1.png) · [记录](baseline-dev/02/06_grants/metrics.json)|
|[07_orientation](baseline-dev/02/07_orientation/brief.pptx)|1|50/50|11.5|0.1683|1.4569|[PNG](baseline-dev/02/07_orientation/page-1.png) · [记录](baseline-dev/02/07_orientation/metrics.json)|
|[08_print](baseline-dev/02/08_print/brief.pptx)|2|62/62|11.5|0.2255|1.8362|[PNG](baseline-dev/02/08_print/page-1.png) · [记录](baseline-dev/02/08_print/metrics.json)|

## 已知限制

密集证据仍主要靠表格逐行比较。流程列表把动作和转移条件分开，跨页例外需要回看。清楚可读不等于足以支持最佳决策。当前没有任何独立评分或 A/B/C 实验结果。
