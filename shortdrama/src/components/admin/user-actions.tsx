import { ActionButton } from "./action-button";
import { setUserBlockedAction, setUserRoleAction } from "@/lib/actions/admin/users";

type Props = { userId: string; name: string; blocked: boolean; role: "user" | "admin"; isSelf: boolean };

export function UserActions({ userId, name, blocked, role, isSelf }: Props) {
  if (isSelf) return <span className="text-xs text-muted">Это вы</span>;
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton
        action={setUserBlockedAction.bind(null, userId, !blocked)}
        confirm={blocked ? `Разблокировать ${name}?` : `Заблокировать ${name}? Пользователь не сможет войти, активные сессии будут сброшены.`}
        variant={blocked ? "secondary" : "outline"}
      >
        {blocked ? "Разблокировать" : "Заблокировать"}
      </ActionButton>
      <ActionButton
        action={setUserRoleAction.bind(null, userId, role === "admin" ? "user" : "admin")}
        confirm={role === "admin" ? `Снять права администратора с ${name}?` : `Назначить ${name} администратором? Он получит полный доступ к контенту и пользователям.`}
        variant="ghost"
      >
        {role === "admin" ? "Снять админа" : "Сделать админом"}
      </ActionButton>
    </div>
  );
}
