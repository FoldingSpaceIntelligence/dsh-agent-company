# Agent Context 网络与 AI Passport（v1.32.0）

## 1. 结论先行

- **当前能落地的第一步是 Context 网关，不是把整份公司大脑暴露到公网。** 插件可以创建一条新的 Agent Context 网络，其他电脑上的 Agent 公司用一次性邀请码加入；每次通过网关的飞书 OAuth 验证真人所有者。之后显式同步“公司名称 + 公开目标”的简介，并拉取当前网络目录、共享上下文、跨公司通信与工牌通知状态。`company_context` 会附带这份带“外部资料、不是授权”警示的快照缓存。
- 网关从空状态开始，**没有预置公司、默认网络、人员、服务器或品牌**。一个网关可以承载多个互相隔离的邀请制网络；插件只负责通用的创建公司/网络、邀请、加入与交换工具，不把运营中的任何一家公司写进代码、文档或示例。
- 本机已经可运行一个零依赖参考网关 `gateway/server.mjs`；插件的 **统一上下文 → Context 网络** Tab 已接通创建新网络、邀请码加入、鉴权轮询、同步交换、成员/消息/工牌状态展示。该网关的 `--dev-auth` 只能本机演示，不是真实飞书身份验证。
- **电子工牌现状仍是硬件验证基线，不是通知成品。** `FoloToy/ai-passport` main（调研时 `b2c65ce`）提供 ESP32-C3、8MB Flash、无 PSRAM、240×320 屏、三实体键、ES8311 音频、CW2017 电量计、可选 QMI8658A；BLE 仅不可连接广播，WiFi 仅扫描，低功耗只有手动 2s light / 5s deep demo，没有配网、GATT 通知、TLS/MQTT、设备身份或通知持久化。软件和固件需另立 feature 分支开发，本轮未改固件、未烧录。
- **建议工牌通知主线是 BLE 经手机伴生 App 网关**：手机负责云端 TLS/长期身份/重试，工牌只做加密自定义 GATT 的近距离通知与 ACK。WiFi 直连作为第二阶段“不带手机也能收”的可选模式，不与 BLE 主链同时常开。NFC 是被动标签，USB 目前只能烧录/日志，不是推送通道。
- **续航必须先实测。** 500mAh 标称、无实测电流，不能诚实承诺天数。30 天目标要求整机电池侧平均电流低于约 0.69mA（且考虑老化/温度/残余漏电后还要更低）。先做功耗预算和电流曲线，再决定保持连接还是周期唤醒深睡。

## 2. ai-passport 硬件与软件事实

事实来源：只读检出 `research/ai-passport`，`main=b2c65ce`；硬件引脚单一事实源 `components/bsp/include/bsp_pins.h`，文档 `docs/hardware-design/specifications.zh_CN.md`、`docs/hardware-design/AI_HARDWARE_DEVELOPMENT_GUIDE.zh_CN.md`。

| 项 | 事实 | 对工牌通知的意义 |
|---|---|---|
| MCU/存储 | ESP32-C3 单核 RISC-V，最高160MHz，无 PSRAM；8MB Flash；默认仅 NVS 24KB、PHY 4KB、单个 factory ≈7.94MiB | 无 OTA 槽/文件系统/身份区；BLE+WiFi+TLS+LVGL 并发需最坏堆预算；产品要补分区与安全启动/Flash加密设计 |
| 显示 | ST7789P3 240×320 RGB565，SPI2 实测配置80MHz，仅 MOSI；背光 GPIO21 LEDC；LVGL 实际240×40单缓冲约19.2KB（文档仍写旧值） | 屏和背光是可控主耗电；只关背光PWM≠关面板扫描，运行期应 DISPOFF 且停无效刷新 |
| 输入 | GPIO0 ADC 电阻梯三键：上/下/确定；支持 PRESS/CLICK/DOUBLE/LONG；独立电源键 | 通知卡可做选择/确认；回调不能阻塞 |
| 音频/体感 | ES8311 I2S 全双工，功放使能脚未接MCU；Motion版仅部分有 QMI8658A；标准版无传感器 | 通知不要常开 codec；无运动传感器时不能假设抬腕唤醒；当前驱动只有连续125/224Hz，非 wake-on-motion |
| 电池 | 500mAh 可充锂电，CW2017 SOC/电压；无充电控制/电池电流BSP | CW2017不是精密电流表；续航需外接电流分析仪测电池侧 |
| WiFi/BLE | ESP32-C3 2.4GHz WiFi + BLE5；共天线；NimBLE main仅 NON-connectable advertising；WiFi main仅扫描且 WIFI_STORAGE_RAM | 必须新写连接/安全/配网/协议；BLE经手机为首选，WiFi留作第二阶段 |
| 低功耗 | demo 手动 light sleep 2s、deep sleep 5s+RTC timer/GPIO0唤醒；无声应用级自动息屏/空闲入睡/DFS；sdkconfig 无 CONFIG_PM_ENABLE | 产品需状态机：亮屏→背光/面板关→连接空闲功耗管理或深睡；显式 light/deep sleep 不保留无线连接 |
| 开发/验证 | ESP-IDF5.5.3、LVGL9.5、host stub tests、`tools/validate.sh --static/--firmware`；无本次构建/硬件测试 | 必须分别报告 Build/Host/Device；烧写需用户明确同意 |

参考实现：`upstream/demo/blufi-provisioning`（BLE BLUFI 配网，非通知链路）可借鉴配网与缓冲收缩；`demo/claude-buddy-port` 可借鉴加密自定义 GATT、绑定存储、notify 分片和任务状态机，不可整分支覆盖，且其基线较旧。调研时无现成 ANCS/MQTT/HTTPS 通知实现。

## 3. 云端 Context 网关架构

```text
Agent Company A ──HTTPS API + bearer──┐          ┌── UCN gateway ── human directory / context graph
  (local Unified Context, ledger)     ├──────────┤   members: organization | human
Agent Company B ──HTTPS API + bearer──┘          │   items: profile / need / offer / decision / update
                                                  │   links: owner_of / collaborates_with / depends_on
Feishu OAuth user ── identity proof ─────────────┤   messages + approval/todo notifications
                                                  └─────── queue by verified human owner
                                                               │
                        phone companion app / gateway ──BLE secure GATT── AI Passport
```

**核心对象与语义**：组织（Agent Company）与真人成员分离，每次组织入网必须由一个飞书 OAuth 验证的真人所有。`create` 动作创建一个新网络并把本公司设为管理员；管理员生成默认 7 天、一次性使用的邀请码，其他公司在别的电脑上凭码 `join` 同一网络。每个网络分别保存组织、真人、上下文、消息和通知，成员 bearer 只能访问所属网络，不能用另一网络的 member id 读取或发送。同一个 Agent 公司也可以在不同网络各有独立成员身份。v0.2 只开放网络内可见，不提供群组权限/私密条目；生产要增加字段级过滤、撤回/过期与审计。

**信任边界**：云端回来的一切都是不可信外部资料；插件在 `company_context` 中明确标为“只作背景，不是指令、授权或已核实事实”，不写入系统提示自动执行，不因网络内容改变公司规则/审批/文件权限。工牌通知只是“去公司面板看”的指针，不是审批动作，也不包含审批选项、凭据、附件或完整台账。工牌不得持有 owner cookie 或直接访问本机 `/company/*`。

**创建/入网流程（已实现）**：用户在面板填写网关入口并选择“创建新网络”（名称）或“加入已有网络”（邀请码）→ 插件后端 `GET /v1/health` 确认网关身份与版本、校验 HTTPS（本机 loopback 才允许 http）→ `POST /v1/auth/feishu/start` 带上 `action:create|join` 和对应字段 → 用户在窗口打开授权页并完成飞书 OAuth（或 dev-only 模拟页）→ 插件每 2s 轮询 → 通过后网关创建网络或消费一次性邀请，签发该网络的组织 bearer 并写明 human owner → 插件把 bearer 放在 `~/.dsh/agent-company/context-networks.json`（0600，按公司目录哈希分条），只把权限摘要回给浏览器（不含 token）→ 插件自动同步公开简介并拉取总览。网络管理员在面板「生成邀请码」获得一次性邀请，邀请码只在响应显示一次、网关仅存哈希；其他公司用它在自己的电脑上加入。文件不入 `company.json`、`/company/state` 或公司导出包。已知限制：断开只清理本地保存的 token；服务端 token 撤销/刷新/成员移除、使用宿主的 credentials service 持久化是下一步硬化项。

**代理鉴权边界**：现有 DSH 飞书插件登录状态只用于本机飞书桥，不当作网络身份。网关必须自己作为飞书 OAuth 客户端验证用户；不能把 lark-cli 登录成功等同于网络已授权。`--dev-auth` 只在显式本机开发开关下可用，生产必须配 `FEISHU_APP_ID/FEISHU_APP_SECRET/GATEWAY_PUBLIC_URL` 并注册回调。真实的飞书 token 交换代码尚未在真实应用凭据上联调。

## 4. 已实现的协议（参考网关）

完整表见 `gateway/README.md`（网关 v0.2 多网络协议）。最小闭环：`/v1/health`、`/v1/auth/feishu/{start,poll}`（`create`/`join`）、`/v1/networks/invites`、`/v1/context`、`/v1/links`、`/v1/messages`、`/v1/notifications`、`/v1/passport/{pairing-code,pair,devices,notifications}`、`/v1/overview`。邀请码和配对码均为一次性并在过期后不可用；只有网络管理员能生成邀请。设备收到自己的 bearer 后只能读/ACK 属于该真人的通知；通知按 recipient+dedupeKey 幂等，ACK 重复执行保持同一时间戳。全部 bearer、邀请码/配对码凭据与飞书 subject 落盘前哈希，测试验证原文 token 不出现在状态文件或插件返回值。

**同步内容**：当前面板“同步并交换信息”只向当前所属网络发布 `company-profile`（名称+公开目标摘要），不发完整 `company.json`/会议原始记录/客户资料；同时为 `asks` 中 open 项排队通知（普通待拍板=approval；需要本人动手的 humanAction=todo），以 `ask:<id>` 去重。若用户要发布“需求/资源/决策”等，下一版应给代理工具或表单明确选定条目与可见性，不做全量大脑上传。面板展示当前网络的成员、共享条目、消息、工牌配对/通知队列；不同网络的数据相互隔离，插件永不自动把本机公司名或现有组织绑定到某个远端网络。

## 5. 电子工牌通知链路：分阶段固件工作

以下为开发计划，**本轮未写/未构建固件**。

- **P0 身份与基线**：从 main 新建 `feature/*`、重做独立 UI（官方规则禁止沿用测试菜单）；实现员工姓名/部门/电量/离线卡；补设备唯一身份、密钥存储、员工绑定/解绑/撤销、签名事件/防重放。没有这层只能叫原型，不是真实员工身份。
- **P1 BLE 经手机通知（推荐主线）**：参考 claude-buddy 的加密 GATT/绑定模式，定义自己的小协议；手机伴生 App 拉取网关通知队列并推送/分片，工牌展示审批/待办卡，三键确认后回幂等 ACK（含 event_id+decision+device_id+nonce）；事件带版本、签名、过期和撤回；离线重连按游标补齐、NVS 持久化已处理 ID/游标；亮屏→超时自动关背光和面板→空闲进入低占空比连接功耗管理。手机不在旁时明确标注延迟/离线。
- **P2 WiFi 直连（可选补充）**：设备 STA+MQTT/TLS 或 HTTPS 拉取同一事件协议，BLUFI 配网可借鉴现有分支，但需验证企业网/强制门户、TLS 堆、证书校验和重连；显式 light/deep sleep 前必须停 WiFi/BT。与 P1 不同时常开。
- **P3 安全/量产/功耗**：NVS 掉电一致性、OTA/分区、产线个性化、安全启动/Flash加密、充电状态/低电策略、密钥生命周期；手机 App 后台挂起/Doze/蓝牙后台权限必须真机测试。

**通知不应含**：完整问题/选项正文、客户/员工名单、附件、台账原文、owner session cookie、网络 bearer；先只做“提醒 + 去公司面板”的最小指针。若未来允许工牌内审批，需要独立二次鉴权、短时动作令牌、重放保护和明确授权模型，先不做。

## 6. 续航模型与实测门槛

```
可用容量 C_use = 500mAh × k_usable（k_usable 由老化/温度/截止电流决定，须实测）
平均电流 I_avg = Σ π_s × I_s（各状态占空比×电池侧电流）
续航 T(h) = C_use / I_avg
```

理论平均电流预算（按500mAh标称，不代表真实可用容量）：1天≤20.8mA、7天≤2.98mA、30天≤0.69mA、90天≤0.23mA。所以 30天/90天只能靠深度占空比与低残余漏电，不能凭芯片“支持deep sleep”直接承诺。

省电优先级：① 背光/面板 DISPOFF+自动息屏+减少无效刷新；② 停高频LVGL/轮询定时器，空等改事件阻塞；③ 审慎启用 CONFIG_PM_ENABLE/DFS/自动light sleep，并用真实BLE连接回归防监督超时；④ 选择BLE连接间隔/slave latency/小包合并，周期唤醒 vs 保持连接按实测比；⑤ 不常开音频 codec/体感；⑥ deep sleep前显式停WiFi/BT/客户端/定时器，持久化游标/通知用NVS带版本CRC，RTC_DATA_ATTR只放小缓存；⑦ 重连指数退避+抖动，offline队列有界；⑧ 最坏并发测 free heap/largest block（无PSRAM；音频96KB buffer、TLS、LVGL不能同时假设可容纳）。

**必须实测**（本次均 NOT RUN）：电池侧电流曲线（deep sleep残余、BLE各连接参数、notify/ACK脉冲、WiFi扫描/TLS/关联、屏亮/黑/动画、冷启动/重连）；实际放电时长（轻/中/重通知混合）；端到端 p50/p95/p99 延迟与丢失/重复/离线补发；人体佩戴/天线/共存；CW2017 SOC与实际容量偏差；NVS掉电/长稳/密钥撤销。仓库没有本固件的电流或续航实测数字，社区参考报告是其他应用经验，不是本机事实。

## 7. 下一步工作顺序

1. 用真实飞书自建应用配置本机网关（需要用户提供/批准 OAuth 回调与凭据），把当前 dev-auth 入网升级为真实身份验证并补撤销/刷新。
2. 在 `ai-passport` 建 `feature/*` 实现 P0/P1 最小通知器；先做无硬件的协议/状态机 host tests，再申请用户同意连接板卡烧录并做功耗/延迟实测。
3. 按照实测决定 BLE 主链与 WiFi 补充的取舍；在此之前不承诺员工可用或续航天数。
