#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
echo "商品图换背景 · 本地服务已启动"
echo "浏览器窗口即将打开；关闭此终端窗口即停止服务。"
(sleep 1; open "http://127.0.0.1:${PORT}/product-bg-studio.html") &
exec python3 -m http.server "${PORT}" --bind 127.0.0.1
