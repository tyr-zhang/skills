#!/usr/bin/env bash
# run_health_check.sh — machine-health-check 的本地包装。
# 定位 fterm-cli 技能脚本，把 remote_checks.sh 投递到目标机器执行，输出原始标记流。
# 用法: run_health_check.sh <host> [--env dev|idc] [--user <user>] [--timeout <seconds>]
#
# 输出为结构化标记（CHK/DISK/INODE/TOPMEM/TOPCPU/BIGLOG/RAW-*），
# 解析、阈值判定与报告生成由 SKILL.md 的工作流约定完成。

set -o pipefail

usage() {
    printf '用法: %s <host> [--env dev|idc] [--user <user>] [--timeout <seconds>]\n' "$0" >&2
    printf '  host: 物理机 IP（10.0.0.1）| IP_ 自动找容器（10.0.0.1_）| Pod ID（POD-1234-1）\n' >&2
    exit 2
}

[ $# -ge 1 ] || usage
HOST="$1"; shift

ENV="dev"; RUN_USER="fit_sre_user"; TIMEOUT="180"
while [ $# -gt 0 ]; do
    case "$1" in
        --env)    ENV="$2"; shift 2 ;;
        --user)   RUN_USER="$2"; shift 2 ;;
        --timeout) TIMEOUT="$2"; shift 2 ;;
        *) printf '未知参数: %s\n' "$1" >&2; usage ;;
    esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PAYLOAD="$SCRIPT_DIR/remote_checks.sh"
[ -r "$PAYLOAD" ] || { printf '❌ 找不到探测脚本: %s\n' "$PAYLOAD" >&2; exit 3; }

# 定位 fterm-cli.sh：环境变量 → 仓库同级 → ~/.claude/skills → ~/.my-jarvis/skills
FTERM="${FTERM_CLI:-}"
if [ -z "$FTERM" ]; then
    for _c in \
        "$SCRIPT_DIR/../../fterm-cli/scripts/fterm-cli.sh" \
        "$HOME/.claude/skills/fterm-cli/scripts/fterm-cli.sh" \
        "$HOME/.my-jarvis/skills/fterm-cli/scripts/fterm-cli.sh"; do
        [ -f "$_c" ] && { FTERM="$_c"; break; }
    done
fi
[ -n "$FTERM" ] && [ -f "$FTERM" ] || {
    printf '❌ 未找到 fterm-cli.sh —— 本技能依赖 fterm-cli 技能。\n' >&2
    printf '   解决：先安装 fterm-cli 技能，或 export FTERM_CLI=/path/to/fterm-cli.sh\n' >&2
    exit 4
}

if [ -z "${TAI_TOKEN:-}" ]; then
    printf '❌ TAI_TOKEN 未设置 —— fterm-cli 需要 it：export TAI_TOKEN=<your-token> 后重试。\n' >&2
    exit 5
fi

printf '🩺 巡检 %s（env=%s user=%s timeout=%ss）…\n' "$HOST" "$ENV" "$RUN_USER" "$TIMEOUT" >&2

exec bash "$FTERM" exec \
    --host "$HOST" \
    --script "$(cat "$PAYLOAD")" \
    --user "$RUN_USER" \
    --env "$ENV" \
    --timeout "$TIMEOUT"
