from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.modules.system.auth.models import RolePermission, User
from app.modules.system.auth.permissions import SUPER_ADMIN_PERMISSION
from app.modules.system.auth.repositories import AuthRepository
from app.modules.system.auth.seed import (
    seed_admin_account,
    seed_system_base_data,
    seed_system_demo_data,
)
from app.modules.system.auth.seed_navigation import system_menus


async def bootstrap(session: AsyncSession) -> User:
    await seed_system_base_data(session)
    return await seed_admin_account(
        session,
        username="qa-initial-admin",
        password="isolated-test-only",
        display_name="初始管理员",
        reset_password=False,
    )


async def test_clean_database_has_working_admin_without_demo_users(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as session:
        admin = await bootstrap(session)
        repo = AuthRepository(session)
        identity = await repo.get_user_identity_by_id(admin.id)
        assert identity is not None
        assert identity.roles == ["超级管理员"]
        assert SUPER_ADMIN_PERMISSION in identity.permissions
        menus = await repo.list_menus_for_permissions(identity.permissions)
        assert {menu.path for menu in menus} == {m.path for m in system_menus() if m.is_active}
        assert list(await session.scalars(select(User.username))) == [admin.username]


async def test_empty_grants_repaired_once_without_resetting_existing_admin(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as session:
        admin = await bootstrap(session)
        original = (admin.id, admin.password_hash)
        # 重现旧版非演示账套，用户与角色已存在，授权表为空。
        await session.execute(delete(RolePermission))
        await session.commit()
        repo = AuthRepository(session)
        before = await repo.get_user_identity_by_id(admin.id)
        assert before is not None and not before.permissions
        for _ in range(2):
            current = await bootstrap(session)
            assert (current.id, current.password_hash) == original
            identity = await repo.get_user_identity_by_id(current.id)
            assert identity is not None and SUPER_ADMIN_PERMISSION in identity.permissions
            grants = list(await session.scalars(select(RolePermission)))
            assert len(grants) == 4
            assert {grant.role_id for grant in grants} == {"role-admin"}


async def test_existing_grants_are_not_reset_or_extended(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as session:
        await seed_system_demo_data(session)
        repo = AuthRepository(session)
        await repo.set_role_permissions(
            role_id="role-admin", permission_ids=["perm-dashboard-view"]
        )
        await session.commit()
        await seed_system_base_data(session)
        admin = await repo.get_user_identity_by_username("admin")
        assert admin is not None and admin.permissions == ["dashboard:view"]
        ordinary = await repo.get_user_identity_by_username("demo")
        assert ordinary is not None and SUPER_ADMIN_PERMISSION not in ordinary.permissions
