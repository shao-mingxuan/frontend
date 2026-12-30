import React from 'react';
import {
  DashboardOutlined,
  UserOutlined,
  SettingOutlined,
  LockOutlined,
  TeamOutlined,
  ProfileOutlined,
  SafetyOutlined,
  AppstoreOutlined,
  ShoppingOutlined,
  ShoppingCartOutlined,
  FileTextOutlined,
  ApartmentOutlined,
  MenuOutlined,
  FileSearchOutlined,
  AuditOutlined,
  LoginOutlined,
  CarOutlined,
  PayCircleOutlined,
  RollbackOutlined,
  UnorderedListOutlined,
  ContactsOutlined,
  CrownOutlined,
  GiftOutlined,
  TagsOutlined,
  FireOutlined,
  BookOutlined,
  FolderOutlined,
  FolderOpenOutlined,
  MailOutlined,
} from '@ant-design/icons';
import type { RouteConfig } from '@/types';
import { useAuthStore } from '@/store/auth.store';
import { canReadResourceAnalytics } from '@/utils/resourceAnalytics';

/**
 * 路由配置表
 * - authority: 允许访问的角色/权限标识数组
 * - hideInMenu: 是否在菜单中隐藏
 * - icon: 菜单图标
 */
export const routeConfigs: RouteConfig[] = [
  {
    path: '/dashboard',
    name: '工作台',
    icon: React.createElement(DashboardOutlined),
    component: React.lazy(() => import('@/pages/dashboard')),
  },
  {
    path: '/trade',
    name: '交易中心',
    icon: React.createElement(ShoppingOutlined),
    authority: ['admin', 'order:read', 'logistics:read', 'payment:read', 'refund:read'],
    children: [
      {
        path: '/trade/order',
        name: '订单管理',
        icon: React.createElement(ShoppingCartOutlined),
        component: React.lazy(() => import('@/pages/order')),
        authority: ['admin', 'order:read'],
      },
      {
        path: '/trade/logistics',
        name: '物流管理',
        icon: React.createElement(CarOutlined),
        component: React.lazy(() => import('@/pages/logistics')),
        authority: ['admin', 'logistics:read'],
      },
      {
        path: '/trade/payment',
        name: '支付管理',
        icon: React.createElement(PayCircleOutlined),
        component: React.lazy(() => import('@/pages/payment')),
        authority: ['admin', 'payment:read'],
      },
      {
        path: '/trade/refund',
        name: '退款售后',
        icon: React.createElement(RollbackOutlined),
        component: React.lazy(() => import('@/pages/refund')),
        authority: ['admin', 'refund:read'],
      },
    ],
  },
  {
    path: '/product',
    name: '商品中心',
    icon: React.createElement(AppstoreOutlined),
    authority: ['admin', 'product:read'],
    children: [
      {
        path: '/product/list',
        name: '商品列表',
        icon: React.createElement(UnorderedListOutlined),
        component: React.lazy(() => import('@/pages/product')),
        authority: ['admin', 'product:read'],
      },
      {
        path: '/product/category',
        name: '商品分类',
        icon: React.createElement(ApartmentOutlined),
        component: React.lazy(() => import('@/pages/product/Category')),
        authority: ['admin', 'product:category'],
      },
    ],
  },
  {
    path: '/member',
    name: '会员中心',
    icon: React.createElement(TeamOutlined),
    authority: ['admin', 'member:read'],
    children: [
      {
        path: '/member/list',
        name: '会员列表',
        icon: React.createElement(ContactsOutlined),
        component: React.lazy(() => import('@/pages/member')),
        authority: ['admin', 'member:read'],
      },
      {
        path: '/member/level',
        name: '会员等级',
        icon: React.createElement(CrownOutlined),
        component: React.lazy(() => import('@/pages/member/Level')),
        authority: ['admin', 'member:read', 'member:level'],
      },
    ],
  },
  {
    path: '/marketing',
    name: '营销中心',
    icon: React.createElement(GiftOutlined),
    authority: ['admin', 'coupon:read', 'promotion:read', 'marketing:read'],
    children: [
      {
        path: '/marketing/coupon',
        name: '优惠券',
        icon: React.createElement(TagsOutlined),
        component: React.lazy(() => import('@/pages/marketing/Coupon')),
        authority: ['admin', 'coupon:read', 'marketing:read'],
      },
      {
        path: '/marketing/promotion',
        name: '营销活动',
        icon: React.createElement(FireOutlined),
        component: React.lazy(() => import('@/pages/marketing/Promotion')),
        authority: ['admin', 'promotion:read', 'marketing:read'],
      },
    ],
  },
  {
    path: '/content',
    name: '内容管理',
    icon: React.createElement(FileTextOutlined),
    component: React.lazy(() => import('@/pages/content')),
    authority: ['admin', 'content:read'],
  },
  {
    path: '/resource',
    name: '资源管理',
    icon: React.createElement(FolderOutlined),
    authority: ['admin', 'file:read', 'email:read'],
    children: [
      {
        path: '/resource/file',
        name: '文件管理',
        icon: React.createElement(FolderOpenOutlined),
        component: React.lazy(() => import('@/pages/resource/File')),
        authority: ['admin', 'file:read'],
      },
      {
        path: '/resource/email',
        name: '邮件通知',
        icon: React.createElement(MailOutlined),
        component: React.lazy(() => import('@/pages/resource/Email')),
        authority: ['admin', 'email:read'],
      },
      {
        path: '/resource/analytics',
        name: '资源分析',
        icon: React.createElement(DashboardOutlined),
        component: React.lazy(() => import('@/pages/resource/Analytics')),
        authority: ['admin', 'file:read'],
        // Existing authority arrays use OR; gate this menu only with the required AND.
        get hideInMenu() {
          return !canReadResourceAnalytics(useAuthStore.getState().userInfo);
        },
      },
    ],
  },
  {
    path: '/user',
    name: '用户管理',
    icon: React.createElement(UserOutlined),
    authority: ['admin', 'user:read'],
    children: [
      {
        path: '/user/list',
        name: '用户列表',
        icon: React.createElement(TeamOutlined),
        component: React.lazy(() => import('@/pages/user-management')),
        authority: ['admin', 'user:read'],
      },
      {
        path: '/user/profile',
        name: '个人中心',
        icon: React.createElement(ProfileOutlined),
        component: React.lazy(() => import('@/pages/user-management/Profile')),
        hideInMenu: true,
      },
    ],
  },
  {
    path: '/system',
    name: '系统管理',
    icon: React.createElement(SettingOutlined),
    authority: ['admin'],
    children: [
      {
        path: '/system/role',
        name: '角色管理',
        icon: React.createElement(SafetyOutlined),
        component: React.lazy(() => import('@/pages/system-settings/Role')),
        authority: ['admin'],
      },
      {
        path: '/system/permission',
        name: '权限管理',
        icon: React.createElement(LockOutlined),
        component: React.lazy(() => import('@/pages/system-settings/Permission')),
        authority: ['admin'],
      },
      {
        path: '/system/dict',
        name: '字典管理',
        icon: React.createElement(BookOutlined),
        component: React.lazy(() => import('@/pages/system-settings/Dict')),
        authority: ['admin'],
      },
      {
        path: '/system/dept',
        name: '部门管理',
        icon: React.createElement(ApartmentOutlined),
        component: React.lazy(() => import('@/pages/department')),
        authority: ['admin'],
      },
      {
        path: '/system/menu',
        name: '菜单管理',
        icon: React.createElement(MenuOutlined),
        component: React.lazy(() => import('@/pages/menu-management')),
        authority: ['admin'],
      },
    ],
  },
  {
    path: '/log',
    name: '日志管理',
    icon: React.createElement(FileSearchOutlined),
    authority: ['admin', 'log:read'],
    children: [
      {
        path: '/log/operation',
        name: '操作日志',
        icon: React.createElement(AuditOutlined),
        component: React.lazy(() => import('@/pages/log/OperationLog')),
        authority: ['admin', 'log:read'],
      },
      {
        path: '/log/login',
        name: '登录日志',
        icon: React.createElement(LoginOutlined),
        component: React.lazy(() => import('@/pages/log/LoginLog')),
        authority: ['admin', 'log:read'],
      },
    ],
  },
  {
    path: '/settings',
    name: '系统设置',
    icon: React.createElement(SettingOutlined),
    component: React.lazy(() => import('@/pages/system-settings')),
  },
  // 兼容旧版路径
  { path: '/business', redirect: '/trade/order', hideInMenu: true },
  { path: '/business/order', redirect: '/trade/order', hideInMenu: true },
  { path: '/business/content', redirect: '/content', hideInMenu: true },
  { path: '/business/customer', redirect: '/member/list', hideInMenu: true },
];

export default routeConfigs;
