# Nexus 电商中台 · 前端

基于 React 18 + TypeScript + Ant Design 5 的电商全链路运营管理后台，覆盖商品、交易、物流、支付、退款、会员、营销、内容与系统权限等业务板块。

## 技术栈

| 类别 | 选型 |
|------|------|
| 框架 | React 18 + TypeScript |
| UI | Ant Design 5 + @ant-design/icons |
| 路由 | React Router 6（路由懒加载 + 权限守卫） |
| 状态管理 | Zustand |
| 请求 | Axios（统一响应拦截、共享 Promise 刷新与跨会话保护） |
| 图表 | ECharts + echarts-for-react |
| 时间处理 | dayjs |
| 样式 | Less + CSS Modules |
| 构建 | Webpack 5（代码分割、gzip、图片压缩、bundle 分析） |

## 业务板块总览

| 一级菜单 | 路由前缀 | 包含页面 | 核心业务能力 |
|----------|----------|----------|--------------|
| 工作台 | `/dashboard` | 工作台 | 经营指标卡（今日订单、销售额、待发货、待退款、在售商品、会员数）、交易趋势、订单状态分布、支付渠道分布、运营待办、库存预警、最新订单、热销商品与高价值会员排行 |
| 交易中心 | `/trade` | 订单管理 `/trade/order`、物流管理 `/trade/logistics`、支付管理 `/trade/payment`、退款售后 `/trade/refund` | 订单全生命周期流转、发货与退款弹窗、订单详情抽屉；物流轨迹与异常处理；支付流水确认/关闭/退款；退款审核/拒绝/撤销/打款 |
| 商品中心 | `/product` | 商品列表 `/product/list`、商品分类 `/product/category` | 商品 CRUD、上下架、库存调整、库存预警、二级分类树管理 |
| 会员中心 | `/member` | 会员列表 `/member/list`、会员等级 `/member/level` | 会员检索排序、等级标签、调级、积分调整、会员详情与最近订单；会员等级阶梯、成长值门槛、折扣与权益配置 |
| 营销中心 | `/marketing` | 优惠券 `/marketing/coupon`、营销活动 `/marketing/promotion` | 优惠券与活动 CRUD、发布/暂停/恢复/结束状态流转、发放核销与预算进度 |
| 内容管理 | `/content` | 内容管理 | 文章/资讯的搜索、新增、编辑、发布状态管理 |
| 资源管理 | `/resource` | 文件管理 `/resource/file`、邮件通知 `/resource/email`、资源分析 `/resource/analytics` | 真实文件上传/下载/删除、单文件重命名、批量重命名；模拟发送邮件与记录管理；7/30/90 天上传、邮件、类型、收件人及数据质量分析（同时需要文件与邮件查看权限） |
| 用户管理 | `/user` | 用户列表 `/user/list`、个人中心 `/user/profile` | 后台账号管理、角色分配、状态管理、个人资料 |
| 系统管理 | `/system` | 角色管理 `/system/role`、权限管理 `/system/permission`、字典管理 `/system/dict`、部门管理 `/system/dept`、菜单管理 `/system/menu` | 角色 L1–L5 分级、数据范围、权限树分配、权限码管理、字典/部门/菜单配置（仅 admin） |
| 日志管理 | `/log` | 操作日志 `/log/operation`、登录日志 `/log/login` | 操作与登录审计日志查询、清空（admin 或 `log:read`） |
| 系统设置 | `/settings` | 系统设置 | 基本设置、交易设置、通知设置、安全设置，前后端持久化 |

> 兼容旧地址：`/business` → `/trade/order`、`/business/order` → `/trade/order`、`/business/content` → `/content`、`/business/customer` → `/member/list`。

## 核心状态流转

### 订单状态机
```
待付款 pending ──确认收款(pay)──► 待发货 paid ──发货(ship)──► 已发货 shipped ──确认收货(confirm)──► 已完成 completed
待付款 pending ──取消(cancel)──► 已取消 cancelled
待发货 / 已发货 / 已完成 ──发起退款(refund)──► 退款中 refunding ──退款完成──► 已退款 refunded
```
- 订单页与订单详情抽屉会根据当前状态动态展示对应操作按钮。
- 订单页支持「新建订单」：选择会员、在售商品明细与优惠券，后端自动计算会员折扣/满减折扣/包邮并生成待支付流水。
- 发货弹窗支持选择物流公司并生成运单；退款弹窗支持退款金额、退款类型与原因。
- 确认收款会联动扣减库存与累计销量、累计会员成长值/积分并自动升降级、核销优惠券；退款完成后自动回补库存、回退会员权益并退回优惠券。
- 取消订单会同步关闭待支付流水；退款审核结果会由后端同步回订单状态。

### 物流状态机
```
待揽收 ──揽收──► 已揽收 ──发运──► 运输中 ──派送──► 派送中 ──签收──► 已签收
任意非终态 ──标记异常──► 运输异常 ──恢复运输──► 运输中 / ──签收──► 已签收
```
- 物流签收会由后端自动把关联的已发货订单更新为已完成。

### 支付状态机
```
待支付 ──确认收款──► 支付成功 ──退款──► 已退款
待支付 ──标记失败──► 支付失败 ──重新发起──► 待支付
待支付 ──关闭交易──► 已关闭（关联待付款订单取消）
```

### 退款状态机
```
待审核 ──同意──► 退款中 ──确认打款──► 已退款
待审核 ──拒绝──► 已拒绝（订单恢复到申请前状态）
待审核 ──撤销──► 已撤销（订单恢复到申请前状态）
```

### 优惠券 / 营销活动
```
草稿 ──发布/上线──► 进行中 ──暂停──► 已暂停 ──恢复──► 进行中
进行中 / 已暂停 ──结束──► 已结束
```

## 权限模型

- 路由配置 [src/router/routes.tsx](src/router/routes.tsx) 中通过 `authority` 声明可访问该页面/菜单的权限码或角色。
- 路由守卫 `AuthorityGuard`（[src/router/index.tsx](src/router/index.tsx)）校验：`role === 'admin'` 放行全部，否则校验 `userInfo.permissions`。
- 侧边栏菜单按同一份 `routeConfigs` 过滤，无权限的菜单不展示。
- 业务页面通过 [usePermission](src/hooks/usePermission.ts) 控制写操作按钮显隐（如 `order:write`、`refund:write`、`product:write`、`coupon:write`、`member:level`），只读角色仅能查看。
- 后端已同步启用接口权限码校验，前端隐藏按钮与后端拦截保持一致。
- 演示账号：
  - `admin / admin`：L1 超级管理员，全部权限
  - `editor01 / 123456`：L3 运营编辑，可编辑业务模块
  - `viewer01 / 123456`：L4 查看者，仅只读

## 目录结构

```
src/
├── assets/styles/          # 全局样式、变量、页面通用样式（pages.module.less）
├── components/
│   ├── common/
│   │   ├── SearchTable.tsx     # 搜索表单 + 表格 + 分页 + 批量操作 + 外部刷新 ref
│   │   ├── StatCard.tsx        # 通用指标统计卡片
│   │   ├── FlowSteps.tsx       # 通用状态流转步骤条（支持异常状态）
│   │   └── EChartsWrapper.tsx  # ECharts 自适应封装
│   └── layout/
│       ├── AdminLayout.tsx     # 后台整体布局
│       ├── Sidebar.tsx         # 分组菜单、路由权限过滤、展开同步
│       ├── Header.tsx          # 面包屑、运营待办铃铛通知、用户菜单
│       └── Footer.tsx
├── config/
│   ├── app.config.ts           # 应用常量（名称、路径、存储 key）
│   ├── theme.config.ts         # Ant Design 主题
│   └── business.ts             # 业务状态字典、流转步骤、金额格式化
├── hooks/
│   ├── usePermission.ts        # 权限判断 Hook
│   ├── useDebounceFn.ts
│   └── useLoading.ts
├── pages/
│   ├── dashboard/              # 工作台
│   ├── order/                  # 订单管理 + 订单详情抽屉
│   ├── logistics/              # 物流管理
│   ├── payment/                # 支付管理
│   ├── refund/                 # 退款售后
│   ├── product/                # 商品列表 + 商品分类
│   ├── member/                 # 会员列表 + 会员等级
│   ├── marketing/              # 优惠券 + 营销活动
│   ├── content/                # 内容管理
│   ├── resource/               # 文件管理 + 邮件通知
│   ├── user-management/        # 用户列表 + 个人中心
│   ├── system-settings/        # 角色 / 权限 / 字典 / 系统设置
│   ├── department/             # 部门管理
│   ├── menu-management/        # 菜单管理
│   ├── log/                    # 操作日志 / 登录日志
│   └── login/                  # 登录页
├── router/
│   ├── routes.tsx              # 路由与菜单配置表
│   ├── index.tsx               # 路由渲染与权限守卫
│   └── AuthGuard.tsx
├── services/
│   ├── request.ts              # Axios 实例、Token 注入、401 刷新队列、错误提示
│   ├── api.ts                  # 按业务域拆分的 API 方法
│   └── index.ts
├── store/
│   ├── auth.store.ts           # 登录态与用户信息
│   └── app.store.ts            # 侧边栏、面包屑、主题、标签页
├── types/
│   ├── common.ts               # 通用类型（路由、分页、响应）
│   └── ecommerce.ts            # 电商业务类型定义
└── index.tsx                   # 应用入口
```

测试目录与源码分开，按类型划分：

```
tests/
├── unit/                       # Vitest 单元测试，镜像 src 目录结构
│   ├── config/business.test.ts
│   └── utils/index.test.ts
└── e2e/                        # E2E 测试说明（Playwright 用例位于独立项目 ../e2e-tests）
```

## 数据流与请求约定

1. 页面通过 `services/api.ts` 中对应的 `xxxApi` 调用接口。
2. [request.ts](src/services/request.ts) 自动注入 `Authorization: Bearer <token>`，统一解包 `{ code, success, data, message }`，401 时使用 refreshToken 刷新并重试队列。
3. 开发环境 `/api` 通过 webpack devServer 代理到 `http://localhost:3001`。
4. 生产环境接口地址由部署平台环境变量 `API_BASE_URL`（如 Vercel 项目环境变量）提供，由 webpack `DefinePlugin` 注入；未配置时回退为 `/api`。
5. 列表页统一通过 `SearchTable` 的 `fetchData(params)` 返回 `{ list, total, current, pageSize }`；搜索、分页、排序参数直接透传后端。
6. 状态流转操作完成后统一刷新列表、顶部统计与当前详情抽屉。

## 本地运行

```bash
# 1. 启动后端（位于 ../fast-backend，默认 3001 端口）
cd ../fast-backend
.venv/bin/python run.py

# 2. 启动前端
cd ../frontend
npm install
npm run dev        # http://localhost:3000

# 其他命令
npm run type-check # TypeScript 类型检查
npm run build      # 生产构建，产物输出至 dist/
npm run lint       # ESLint 修复
npm run preview    # 构建并本地预览 dist

# 测试命令
npm run test:unit        # Vitest 单元测试（tests/unit）
npm run test:unit:watch  # Vitest 监听模式
npm run test:e2e         # 调用独立项目 ../e2e-tests 的 Playwright E2E 测试
```

## 开发约定

- 页面按业务域放在 `src/pages/<domain>/`，路由与菜单集中在 [routes.tsx](src/router/routes.tsx)，新增页面需同时补充路由、权限码与菜单图标。
- 状态字典统一维护在 [business.ts](src/config/business.ts)，页面从字典取颜色与文案，避免散落硬编码。
- 新增写操作按钮需用 `usePermission()` 判断对应权限码。
- 需要外部触发列表刷新的页面，向 `SearchTable` 传入 `refreshRef`，操作成功后调用 `refreshRef.current?.()`。
- 状态流转展示优先复用 `FlowSteps`，指标卡复用 `StatCard`。
- 开发环境已配置 `output.publicPath = '/'`，保证直接访问 `/trade/order` 等嵌套路由刷新不丢失静态资源。
