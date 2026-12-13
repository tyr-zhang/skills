---
name: machine-health-check
description: 对指定机器做一站式健康巡检（磁盘、inode、内存、swap、CPU 负载、TOP 进程、僵尸进程、监听端口、SSH 存活、OOM 痕迹、大日志文件），经 fterm-cli 远程执行只读脚本并输出结构化体检报告。Use when 用户说 机器巡检 / 健康检查 / 机器体检 / 监控检查 / 检查磁盘内存 / 服务器状态 / 巡检报告 / health check / 那台机器怎么样了，或要求对某台机器、容器、Pod 做例行检查。依赖 fterm-cli 技能（host 支持 IP / IP_ 自动找容器 / Pod ID）。
---

# Machine Health Check（机器健康巡检）

对一台指定机器做只读体检并产出固定格式的巡检报告。低自由度技能：脚本固定、判定阈值固定、报告格式固定——不要自由发挥检查项或改动阈值。

## 前置条件

1. **fterm-cli 技能可用**：本技能通过 fterm-cli 远程执行，`TAI_TOKEN` 已 `export`。
2. 已确认目标 `host`（格式：物理机 IP `10.0.0.1`；不确定容器用 `IP_`；已知 Pod 用 Pod ID）与环境 `--env`（默认 `dev`，IDC 机房传 `idc`）。
3. 巡检是**只读**操作：默认用户 `fit_sre_user`。**不要**用 `root` 跑巡检。

## 工作流（固定四步）

### 1. 执行巡检

```bash
bash "$SKILL_DIR/scripts/run_health_check.sh" <host> [--env dev|idc]
```

`$SKILL_DIR` 是本技能目录（含本文件）。wrapper 会自动定位 fterm-cli 并投递 `scripts/remote_checks.sh`。成功标准：退出码 0 且输出含 `CHK` 行。

### 2. 解析输出标记

远端脚本输出带结构化标记，逐行收集（全部字段都可能有缺省，缺什么在报告里写"未采集"而不是编造）：

| 标记 | 含义 |
|---|---|
| `CHK key=value` | 标量项：host/date/kernel/os/cores/load1/load5/load15/mem_total_mb/mem_avail_mb/mem_used_pct/swap_used_pct/procs_total/zombies/ports_listen/estab_conns/sshd/oom_dmesg/oom_log |
| `DISK <device> <mount> <pct>` | 每个真实挂载点的磁盘使用率 |
| `INODE <device> <mount> <pct>` | inode 使用率 |
| `TOPMEM <pct> <cmd>` / `TOPCPU <pct> <cmd>` | 内存 / CPU 占用前三的进程 |
| `BIGLOG <mb> <path>` | /var/log 下超 512MB 的大文件 |
| `RAW-START <name>` … `RAW-END` | 原始命令输出（df / free / uptime），用作报告附录证据 |

### 3. 按阈值判定（不得修改）

| 检查项 | ✅ 正常 | ⚠️ 需关注 | ❌ 异常 |
|---|---|---|---|
| 磁盘使用率（每个挂载点） | < 70% | 70–84% | ≥ 85%（≥95% 标红置顶） |
| inode 使用率 | < 60% | 60–79% | ≥ 80% |
| 内存（100−mem_used_pct 即可用率） | 可用 ≥ 20% | 可用 10–19% | 可用 < 10% |
| swap_used_pct | = 0 | > 0 且 < 50% | ≥ 50% |
| 负载（load1、load5、load15 各自 / cores） | < 0.7 | 0.7–1.0 | > 1.0 |
| 僵尸进程 zombies | = 0 | 1–10 | > 10 |
| OOM 痕迹（oom_dmesg + oom_log） | = 0 | — | > 0（高优置顶） |
| 大日志 BIGLOG | — | 单文件 ≥ 1GB | ≥ 5GB |
| sshd | = yes | — | = no |

判定取各项中**最差**的一档作为总体结论：全 ✅ = 🏥 健康；含 ⚠️ 无 ❌ = ⚠️ 需关注；含 ❌ = ❌ 异常。

### 4. 输出报告（固定模板）

```
🏥 机器健康巡检报告 — <host>（<env>）
时间：<date> · 用户：fit_sre_user（只读）· 内核：<kernel> · 系统：<os>
总体：<🏥 健康 / ⚠️ 需关注（N 项）/ ❌ 异常（N 项）>
──────────────────────────────
| 检查项 | 当前值 | 判定 | 说明 |
（按 阈值表 顺序逐项列出；磁盘按使用率降序逐挂载点一行）
──────────────────────────────
⚠️/❌ 异常明细与建议：
1. <项>：<当前值> → <一句话建议，例如：清理 /var/log 大文件或扩容；排查 OOM 进程；重启僵死服务>
（无异常时写"全部通过"）
📄 TOP 进程：TOPMEM / TOPCPU 各三行
📎 证据（折叠引用 RAW 块中 df / free / uptime）
```

建议必须具体到检查项本身（如"某挂载 96% → du 定位大目录或扩容"），不要泛泛的"建议关注"。

## 失败处理

- wrapper 报 `TAI_TOKEN 未设置` → 让用户 `export TAI_TOKEN=...` 后重试，不要伪造报告。
- fterm 退出码非 0 / host 不可达 → 按原文展示错误，再用 `fterm-cli.sh disk <host>` 与 `mem <host>` 单项复测定位是整体不可达还是单项失败。
- 输出缺某类标记（如无 BIGLOG）→ 该项在报告中标"未采集"，判定跳过，不臆造数值。

## 多机巡检

对多台机器：逐台执行并在最后追加一张**汇总对比表**（行=机器，列=磁盘峰值/内存可用/负载/僵尸/OOM/总体），异常机器排前面。

## 禁止行为

1. ❌ 不用 `root` 执行巡检，不在远端执行任何写操作（本技能只读）。
2. ❌ 不修改阈值或漏报 ❌/⚠️ 项来"让报告好看"。
3. ❌ 不在报告中编造未采集到的数值。
4. ❌ 不把 TAI_TOKEN 或完整原始输出粘贴进对话（只引用报告所需的行）。
