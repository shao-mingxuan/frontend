# E2E 测试说明

前端本身的 E2E（Playwright）用例不在本目录维护，而是位于相邻的独立项目：

- `../e2e-tests/e2e/tests/`：登录、导航、CRUD 等端到端用例
- `../e2e-tests/scripts/crawler/`：爬虫脚本

在 `frontend` 目录下执行 `npm run test:e2e` 即调用 `../e2e-tests` 的 Playwright 测试。

本目录不放置 Vitest 单元测试；单元测试统一放在 `tests/unit/`，由 `npm run test:unit` 执行。
