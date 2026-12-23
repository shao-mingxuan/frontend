import { useAuthStore } from '@/store';

/**
 * 权限判断 Hook
 * 超级管理员（admin）拥有全部权限；其余角色按登录返回的 permissions 判断
 */
export const usePermission = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const isAdmin = userInfo?.role === 'admin';
  const permissions = userInfo?.permissions || [];

  const can = (code?: string | string[]): boolean => {
    if (!code) return true;
    if (isAdmin) return true;
    const codes = Array.isArray(code) ? code : [code];
    return codes.some((item) => permissions.includes(item));
  };

  return { can, isAdmin, userInfo };
};

export default usePermission;
