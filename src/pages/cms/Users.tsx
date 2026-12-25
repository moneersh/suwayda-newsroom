import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Loader2, Shield, UserPlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { TablePagination, paginate } from '@/components/cms/TablePagination';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

export default function CMSUsers() {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [pendingRoleChange, setPendingRoleChange] = useState<{ userId: string; userName: string; currentRole: string; newRole: 'admin' | 'editor' | 'journalist' } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ userId: string; userName: string } | null>(null);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserDisplayName, setNewUserDisplayName] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'editor' | 'journalist'>('journalist');
  const [page, setPage] = useState(1);
  const perPage = 15;

  const { data: usersWithRoles, isLoading } = useQuery({
    queryKey: ['cms-users'],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('*');
      
      if (rolesError) throw rolesError;

      return profiles.map((profile) => ({
        ...profile,
        role: roles.find((r) => r.user_id === profile.id)?.role || 'journalist',
      }));
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: 'admin' | 'editor' | 'journalist' }) => {
      const response = await supabase.functions.invoke('update-user-role', {
        body: { userId, newRole },
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);
      
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-users'] });
      toast.success(t('cms.saveSuccess'));
      setPendingRoleChange(null);
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async ({ userId }: { userId: string }) => {
      const response = await supabase.functions.invoke('delete-user', {
        body: { userId },
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);
      
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-users'] });
      toast.success(isRTL ? 'تم حذف المستخدم بنجاح' : 'User deleted successfully');
      setPendingDelete(null);
    },
    onError: (error: any) => {
      toast.error(error.message);
      setPendingDelete(null);
    },
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await supabase.functions.invoke('create-user', {
        body: {
          email: newUserEmail,
          password: newUserPassword,
          displayName: newUserDisplayName,
          role: newUserRole,
        },
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);
      
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cms-users'] });
      toast.success(isRTL ? 'تم إنشاء المستخدم بنجاح' : 'User created successfully');
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setNewUserEmail('');
    setNewUserPassword('');
    setNewUserDisplayName('');
    setNewUserRole('journalist');
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail || !newUserPassword || !newUserDisplayName) {
      toast.error(isRTL ? 'يرجى ملء جميع الحقول' : 'Please fill all fields');
      return;
    }
    if (newUserPassword.length < 6) {
      toast.error(isRTL ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' : 'Password must be at least 6 characters');
      return;
    }
    createUserMutation.mutate();
  };

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-destructive/20 text-destructive',
      editor: 'bg-warning/20 text-warning',
      journalist: 'bg-info/20 text-info',
    };
    return (
      <Badge className={colors[role]}>
        <Shield className="h-3 w-3 me-1" />
        {t(`roles.${role}`)}
      </Badge>
    );
  };

  const handleRoleChangeRequest = (userId: string, userName: string, currentRole: string, newRole: 'admin' | 'editor' | 'journalist') => {
    if (currentRole === newRole) return;
    setPendingRoleChange({ userId, userName, currentRole, newRole });
  };

  const confirmRoleChange = () => {
    if (pendingRoleChange) {
      updateRoleMutation.mutate({ userId: pendingRoleChange.userId, newRole: pendingRoleChange.newRole });
    }
  };

  const handleDeleteRequest = (userId: string, userName: string) => {
    setPendingDelete({ userId, userName });
  };

  const confirmDelete = () => {
    if (pendingDelete) {
      deleteUserMutation.mutate({ userId: pendingDelete.userId });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-heading">{t('cms.users')}</h1>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4 me-2" />
              {isRTL ? 'إضافة مستخدم' : 'Add User'}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isRTL ? 'إنشاء مستخدم جديد' : 'Create New User'}</DialogTitle>
              <DialogDescription>
                {isRTL 
                  ? 'أدخل بيانات المستخدم الجديد' 
                  : 'Enter the details for the new user'
                }
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="displayName">{t('auth.displayName')}</Label>
                <Input
                  id="displayName"
                  value={newUserDisplayName}
                  onChange={(e) => setNewUserDisplayName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">{t('cms.role')}</Label>
                <Select value={newUserRole} onValueChange={(v: any) => setNewUserRole(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="journalist">{t('roles.journalist')}</SelectItem>
                    <SelectItem value="editor">{t('roles.editor')}</SelectItem>
                    <SelectItem value="admin">{t('roles.admin')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsCreateDialogOpen(false)}
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={createUserMutation.isPending}>
                  {createUserMutation.isPending && (
                    <Loader2 className="h-4 w-4 me-2 animate-spin" />
                  )}
                  {isRTL ? 'إنشاء' : 'Create'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('auth.displayName')}</TableHead>
              <TableHead>{t('cms.role')}</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-end">{t('cms.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : usersWithRoles?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No users found
                </TableCell>
              </TableRow>
            ) : (
              paginate(usersWithRoles || [], page, perPage).map((userRow) => (
                <TableRow key={userRow.id}>
                  <TableCell className="font-medium">
                    {userRow.display_name}
                    {userRow.id === user?.id && (
                      <Badge variant="outline" className="ms-2 text-xs">
                        {isRTL ? 'أنت' : 'You'}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{getRoleBadge(userRow.role)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {format(new Date(userRow.created_at), 'PP', { locale: isRTL ? ar : enUS })}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      {userRow.id === user?.id ? (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div>
                                <Select value={userRow.role} disabled>
                                  <SelectTrigger className="w-32 opacity-50 cursor-not-allowed">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="journalist">{t('roles.journalist')}</SelectItem>
                                    <SelectItem value="editor">{t('roles.editor')}</SelectItem>
                                    <SelectItem value="admin">{t('roles.admin')}</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>{isRTL ? 'لا يمكنك تغيير دورك الخاص' : 'You cannot change your own role'}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ) : (
                        <>
                          <Select
                            value={userRow.role}
                            onValueChange={(value: 'admin' | 'editor' | 'journalist') =>
                              handleRoleChangeRequest(userRow.id, userRow.display_name, userRow.role, value)
                            }
                            disabled={updateRoleMutation.isPending}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="journalist">{t('roles.journalist')}</SelectItem>
                              <SelectItem value="editor">{t('roles.editor')}</SelectItem>
                              <SelectItem value="admin">{t('roles.admin')}</SelectItem>
                            </SelectContent>
                          </Select>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDeleteRequest(userRow.id, userRow.display_name)}
                                  disabled={deleteUserMutation.isPending}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{isRTL ? 'حذف المستخدم' : 'Delete user'}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={page}
        totalItems={usersWithRoles?.length || 0}
        perPage={perPage}
        onPageChange={setPage}
        isRTL={isRTL}
      />

      <AlertDialog open={!!pendingRoleChange} onOpenChange={(open) => !open && setPendingRoleChange(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isRTL ? 'تأكيد تغيير الدور' : 'Confirm Role Change'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isRTL
                ? `هل أنت متأكد من تغيير دور "${pendingRoleChange?.userName}" من "${t(`roles.${pendingRoleChange?.currentRole}`)}" إلى "${t(`roles.${pendingRoleChange?.newRole}`)}"؟`
                : `Are you sure you want to change "${pendingRoleChange?.userName}"'s role from "${t(`roles.${pendingRoleChange?.currentRole}`)}" to "${t(`roles.${pendingRoleChange?.newRole}`)}"?`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateRoleMutation.isPending}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmRoleChange} disabled={updateRoleMutation.isPending}>
              {updateRoleMutation.isPending && <Loader2 className="h-4 w-4 me-2 animate-spin" />}
              {isRTL ? 'تأكيد' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isRTL ? 'تأكيد حذف المستخدم' : 'Confirm Delete User'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isRTL
                ? `هل أنت متأكد من حذف المستخدم "${pendingDelete?.userName}"؟ لا يمكن التراجع عن هذا الإجراء.`
                : `Are you sure you want to delete "${pendingDelete?.userName}"? This action cannot be undone.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteUserMutation.isPending}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete} 
              disabled={deleteUserMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUserMutation.isPending && <Loader2 className="h-4 w-4 me-2 animate-spin" />}
              {isRTL ? 'حذف' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}