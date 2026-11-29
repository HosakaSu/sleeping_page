# Sleeping Page 睡眠记录

[English guide](README.md)

[在线睡眠看板](https://hosakasu.github.io/sleeping_page)

Sleeping Page 将 Garmin Connect 的睡眠记录生成中英文静态网站和 GitHub 个人主页 SVG。项目的灵感来自 [running_page](https://github.com/yihong0618/running_page)，同步流程参考了 [HosakaSu/running_page](https://github.com/HosakaSu/running_page) 的设计。Python 同步程序按日期合并记录，写入 SQLite，并将网页数据导出至 `src/static/sleeps.json`。发布网站后，访客可以读取网页中包含的逐夜记录。

| 页面 | 使用方法 |
| --- | --- |
| 仪表盘 `/` | 选择日期，在四阶段睡眠图中查看深睡、浅睡、REM 和清醒时段。在作息窗口中对照入睡与起床时间。点击热力图上的 **↓ PNG**，导出当前年份和指标的卡片。 |
| 睡眠波谱墙 `/stages` | 按年份或睡眠质量筛选。点击某一晚查看详情。 |
| 汇总 `/summary` | 查看各周期的睡眠总量、趋势和目标。 |
| 个人主页 SVG | 将睡眠日历、网格图、环形图或年度汇总嵌入 GitHub 个人主页。 |

## 1. 安装依赖并连接 Garmin

在仓库根目录执行以下命令。使用 Python 3.12 和 Node 20 或 22 的最新补丁版本。

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
corepack enable pnpm
COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm install --frozen-lockfile
```

如果已使用 `running_page`，同一 Garmin 账号和地区可以直接复用**完全相同的 `GARMIN_SECRET_STRING`**。首次获取令牌时，在私人终端替换下列占位符后执行命令。中国区账号在末尾加上 `--is-cn`。

```sh
python sleep_page/get_garmin_secret.py '<email>' '<password>'
```

输出内容是登录令牌。在 Bash 中执行 `read -rs GARMIN_SECRET_STRING`，粘贴令牌后按回车，再执行 `export GARMIN_SECRET_STRING`。此方式避免将令牌值写入命令历史。请勿将凭据提交到 Git。

## 2. 同步记录并预览

每次选择一条命令。首次同步默认回溯 180 天。后续同步会重新获取最近的记录，并检查最近 14 天的缺失日期。中国区账号须在所选命令末尾加上 `--is-cn`。

```sh
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING"
# 回填最近 365 天
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING" --days 365
# 或从指定日期开始回填
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING" --start-date 2023-01-01
```

离线导入时，将 Garmin GDPR 导出包内的睡眠 JSON 文件解压至 `SLEEP_OUT/` 顶层，再执行 `python sleep_page/json_sync.py`。每个文件可包含单日对象或多日记录列表。Git 会忽略原始文件和本地数据库。要发布离线导入的记录，请提交更新后的 `src/static/sleeps.json`。

执行 `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm dev`，在浏览器中打开 Vite 输出的本地地址。记录为空时，`use_demo_when_empty` 控制网页是否显示演示数据。

## 3. 设置每日同步和自动部署

1. 在自己的仓库中启用 Actions。打开 **Settings → Secrets and variables → Actions**，添加仓库密钥 `GARMIN_SECRET_STRING`。中国区使用 `GARMIN_SECRET_STRING_CN`。
2. 编辑 `.github/workflows/sleep_data_sync.yml`。将 `SYNC_TYPE` 设为 `garmin`、`garmin_cn` 或 `only_json`。运行器只能访问仓库中的文件，无法读取本地被忽略的原始导出。如果运行器能直接连接 Garmin，可将 `USE_CLOUDFLARE_WARP` 设为 `'false'`。修改 `ATHLETE` 和 `TITLE` 可调整自动生成的 SVG。
3. 打开 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。允许同步工作流向所选分支推送数据提交。`BUILD_GH_PAGES` 为 `'true'` 时，同步成功后会从该分支重新构建 Pages。
4. 打开 **Actions → Sleep Data Sync → Run workflow** 并选择分支。日常同步可保留默认输入。回填时填写 `days` 或 `start_date`，两者只能选一项。增量同步的 `resync_days` 默认为 3。定时任务每天 **UTC 04:00（UTC+8 12:00）** 在默认分支运行。

### Vercel 和容器部署

在 Vercel 中导入仓库，将仓库根目录设为项目根目录。仓库配置指定构建目录为 `dist/`，并处理直接访问 `/summary` 和 `/stages` 的请求。

如需使用 Nginx 提供已提交的数据，执行以下命令，然后访问 `http://localhost:8080`。

```sh
docker build -t sleep-page .
docker run --rm -p 8080:80 sleep-page
```

如需在 BuildKit 构建期间更新数据，选择以下一条命令。中国区将 `garmin` 改为 `garmin_cn`。离线示例读取一个已解压的睡眠 JSON 文件。构建结果仅写入镜像。

```sh
docker build --no-cache-filter data --build-arg SYNC_TYPE=garmin --secret id=garmin,env=GARMIN_SECRET_STRING -t sleep-page .
docker build --no-cache-filter data --build-arg SYNC_TYPE=only_json --secret id=sleep_json,src=SLEEP_OUT/sleep.json -t sleep-page .
```

## 4. 个性化配置

编辑 `config.yml` 后重新构建网站。通过 `athlete`、`title`、`avatar` 设置名称、标题和头像。`locale` 支持 `zh` 和 `en`，`theme` 支持 `dark` 和 `light`。在 `goals` 下设置 `daily_hours`、`weekly_hours`、`monthly_hours`、`yearly_hours` 和 `target_score`。为 `target_bedtime` 和 `target_wake_time` 填写带引号的 24 小时时间，例如 `'23:30'` 和 `'07:30'`。

## 5. 在 GitHub 个人主页嵌入 SVG

将以下 Markdown 粘贴到个人主页 README。将 `HosakaSu/sleeping_page` 替换为自己的公开仓库。`HEAD` 指向默认分支。同步工作流还会生成当前年份的 `assets/github_YYYY.svg`。

```markdown
![睡眠日历](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/github.svg)
![睡眠网格图](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/grid.svg)
![睡眠环形图](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/circular.svg)
![年度睡眠汇总](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/year_summary.svg)
```

## 致谢

- 感谢 [yihong0618/running_page](https://github.com/yihong0618/running_page) 提出个人运动仪表盘与 SVG 海报的原创构想。
