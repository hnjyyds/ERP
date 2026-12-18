from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from app.api.auth_dependencies import CurrentUserDep
from app.modules.system.auth.permissions import SUPER_ADMIN_PERMISSION
from app.modules.system.auth.providers import get_auth_service
from app.modules.system.auth.schemas import AssignableUserResponse, CurrentUserResponse
from app.modules.system.auth.services import AuthService
from app.modules.system.dashboard.providers import get_dashboard_service
from app.modules.system.dashboard.schemas import (
    AnnouncementCreate,
    AnnouncementResponse,
    DashboardResponse,
    NotificationListResponse,
    NotificationPath,
    NotificationReadAllResponse,
    NotificationResponse,
    ScheduleCreate,
    ScheduleEventPath,
    ScheduleEventResponse,
    ScheduleUpdate,
    ShortcutCreate,
    ShortcutPath,
    ShortcutResponse,
    TodoCreate,
    TodoCreateResponse,
    TodoTaskPath,
    TodoTaskResponse,
    TodoUpdate,
)
from app.modules.system.dashboard.services import (
    DashboardService,
)
from app.schemas.responses import ApiResponse

router = APIRouter(tags=["dashboard"])


def _can_create_announcement(user: CurrentUserResponse) -> bool:
    return SUPER_ADMIN_PERMISSION in user.permissions


def _resolve_schedule_event_path(
    schedule_id: Annotated[str, Path(min_length=1, max_length=80)],
) -> ScheduleEventPath:
    return ScheduleEventPath(schedule_id=schedule_id)


def _resolve_notification_path(
    notification_id: Annotated[str, Path(min_length=1, max_length=80)],
) -> NotificationPath:
    return NotificationPath(notification_id=notification_id)


def _resolve_shortcut_path(
    shortcut_id: Annotated[str, Path(min_length=1, max_length=80)],
) -> ShortcutPath:
    return ShortcutPath(shortcut_id=shortcut_id)


def _resolve_todo_path(
    todo_id: Annotated[str, Path(min_length=1, max_length=80)],
) -> TodoTaskPath:
    return TodoTaskPath(todo_id=todo_id)


@router.get("/dashboard", response_model=ApiResponse[DashboardResponse])
async def get_dashboard(
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[DashboardResponse]:
    dashboard = await service.get_dashboard(current_user=current_user)
    return ApiResponse(data=dashboard)


@router.post(
    "/schedules",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[ScheduleEventResponse],
)
async def create_schedule_event(
    payload: ScheduleCreate,
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[ScheduleEventResponse]:
    schedule_event = await service.create_schedule_event(user_id=current_user.id, payload=payload)
    return ApiResponse(data=schedule_event)


@router.delete("/schedules/{schedule_id}", response_model=ApiResponse[ScheduleEventResponse])
async def delete_schedule_event(
    path: Annotated[ScheduleEventPath, Depends(_resolve_schedule_event_path)],
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[ScheduleEventResponse]:
    schedule_event = await service.delete_schedule_event(
        user_id=current_user.id,
        schedule_id=path.schedule_id,
    )
    if schedule_event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="日程不存在")
    return ApiResponse(data=schedule_event)


@router.patch("/schedules/{schedule_id}", response_model=ApiResponse[ScheduleEventResponse])
async def update_schedule_event(
    path: Annotated[ScheduleEventPath, Depends(_resolve_schedule_event_path)],
    payload: ScheduleUpdate,
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[ScheduleEventResponse]:
    schedule_event = await service.update_schedule_event(
        user_id=current_user.id,
        schedule_id=path.schedule_id,
        payload=payload,
    )
    if schedule_event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="日程不存在")
    return ApiResponse(data=schedule_event)


@router.post(
    "/announcements",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[AnnouncementResponse],
)
async def create_announcement(
    payload: AnnouncementCreate,
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[AnnouncementResponse]:
    if not _can_create_announcement(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="无权限发布公告")
    announcement = await service.create_announcement(payload=payload)
    return ApiResponse(data=announcement)


@router.get("/todos/completed", response_model=ApiResponse[list[TodoTaskResponse]])
async def list_completed_todos(
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[list[TodoTaskResponse]]:
    return ApiResponse(data=await service.list_completed_todos(current_user=current_user))


@router.post(
    "/todos",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[TodoCreateResponse],
)
async def create_todo_tasks(
    payload: TodoCreate,
    current_user: CurrentUserDep,
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[TodoCreateResponse]:
    assignees = await auth_service.list_assignable_users_by_ids(payload.assignee_user_ids)
    todos = await service.create_todo_tasks(
        current_user=current_user,
        payload=payload,
        assignees=assignees,
    )
    return ApiResponse(data=todos)


@router.patch("/todos/{todo_id}", response_model=ApiResponse[TodoTaskResponse])
async def update_todo_task(
    path: Annotated[TodoTaskPath, Depends(_resolve_todo_path)],
    payload: TodoUpdate,
    current_user: CurrentUserDep,
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[TodoTaskResponse]:
    assignee: AssignableUserResponse | None = None
    if payload.owner_user_id:
        users = await auth_service.list_assignable_users_by_ids([payload.owner_user_id])
        assignee = users[0] if users else None
    todo = await service.update_todo_task(
        current_user=current_user,
        todo_id=path.todo_id,
        payload=payload,
        assignee=assignee,
    )
    return ApiResponse(data=todo)


@router.get("/notifications", response_model=ApiResponse[NotificationListResponse])
async def list_notifications(
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
    unread_only: Annotated[bool, Query(description="是否只看未读。")] = False,
) -> ApiResponse[NotificationListResponse]:
    notifications = await service.list_notifications(
        user_id=current_user.id,
        unread_only=unread_only,
    )
    return ApiResponse(data=notifications)


@router.post("/notifications/read-all", response_model=ApiResponse[NotificationReadAllResponse])
async def mark_all_notifications_read(
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[NotificationReadAllResponse]:
    result = await service.mark_all_notifications_read(user_id=current_user.id)
    return ApiResponse(data=result)


@router.delete("/notifications/{notification_id}", response_model=ApiResponse[NotificationResponse])
async def delete_notification(
    path: Annotated[NotificationPath, Depends(_resolve_notification_path)],
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[NotificationResponse]:
    notification = await service.delete_notification(
        user_id=current_user.id,
        notification_id=path.notification_id,
    )
    if notification is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="提醒不存在")
    return ApiResponse(data=notification)


@router.patch(
    "/notifications/{notification_id}/read",
    response_model=ApiResponse[NotificationResponse],
)
async def mark_notification_read(
    path: Annotated[NotificationPath, Depends(_resolve_notification_path)],
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[NotificationResponse]:
    notification = await service.mark_notification_read(
        user_id=current_user.id,
        notification_id=path.notification_id,
    )
    if notification is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="提醒不存在")
    return ApiResponse(data=notification)


@router.post(
    "/shortcuts",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[ShortcutResponse],
)
async def create_shortcut(
    payload: ShortcutCreate,
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[ShortcutResponse]:
    shortcut = await service.create_shortcut(user_id=current_user.id, payload=payload)
    return ApiResponse(data=shortcut)


@router.delete("/shortcuts/{shortcut_id}", response_model=ApiResponse[ShortcutResponse])
async def delete_shortcut(
    path: Annotated[ShortcutPath, Depends(_resolve_shortcut_path)],
    current_user: CurrentUserDep,
    service: Annotated[DashboardService, Depends(get_dashboard_service)],
) -> ApiResponse[ShortcutResponse]:
    shortcut = await service.delete_shortcut(user_id=current_user.id, shortcut_id=path.shortcut_id)
    if shortcut is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="快捷入口不存在")
    return ApiResponse(data=shortcut)
