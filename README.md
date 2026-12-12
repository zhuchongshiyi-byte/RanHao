# 工泥 · 本校竞赛辅助 App

面向南京工业大学学生的竞赛信息汇总工具：查找竞赛、了解校内认定、掌握报名节点、发现符合兴趣的赛事。

- **无需注册登录**，打开即用
- **收藏 / 偏好 / 提醒保存在本机**（localStorage），换设备不自动同步
- **数据来源可查**：竞赛目录来自学校官方文件，未核实信息明确标注「待核实」

> 📦 预编译安装包：[点击直接下载 APK](https://github.com/zhuchongshiyi-byte/RanHao/blob/main/njtech-competition.apk?raw=1)（Android 7.0+，下载后直接安装即可）

## 数据来源

竞赛数据取自《南京工业大学大学生学科竞赛和创新创业实践活动管理办法（修订）》南工校创〔2024〕2 号 **附件 1《学科竞赛和创新创业竞赛活动目录（2024 年）》**，共 **110 项**竞赛，含：

| 类别 | 数量 |
| --- | --- |
| A 类 | 2 |
| B1 类 | 19 |
| B2 类 | 23 |
| B3 类 | 43 |
| C 类 | 23 |

每条竞赛包含：竞赛名称、牵头部门/学院、主办单位、省赛名称、国赛等级、省赛等级、认定类别、学科领域（供参考）、主办方级别（供参考）、业绩点备注（如有）。

**未核实字段**（报名时间、比赛时间、官网、个人/团队、适合年级、校内选拔）统一标注「待核实，以教务处通知为准」，如需补充请编辑 `js/data.js`。

## 目录结构

```text
competition-app/
├── index.html           # 页面骨架
├── css/styles.css       # 简约风样式
├── js/data.js           # 竞赛 + 通知数据（改这里即可更新内容）
├── js/app.js            # 单页应用逻辑
├── android/             # Android WebView 壳工程
└── .github/workflows/   # GitHub Actions 自动构建 APK
```

## 本地预览

直接用浏览器打开 `index.html` 即可；或起一个本地静态服务：

```bash
python -m http.server 8080
# 然后访问 http://localhost:8080
```

## 打包 APK

### 方式一：GitHub Actions（无需本机安装 Android 工具链）

1. 把整个 `competition-app` 目录上传到一个 GitHub 仓库根目录；
2. 打开仓库 **Actions → Build Android APK → Run workflow**；
3. 等 3–6 分钟，在本次运行的 **Artifacts** 里下载 `nanjing-competition-apk`。

### 方式二：本机构建

需要 JDK 17、Android SDK（platform 34 + build-tools 34.0.0）、Gradle 8.7：

```bash
cd android
gradle :app:assembleDebug
```

产物：`android/app/build/outputs/apk/debug/app-debug.apk`

## 应用信息

- 应用名：工泥
- 包名：`com.njtech.competition`
- 版本：1.0.0（versionCode 1）
- 最低系统：Android 7.0（API 24）

