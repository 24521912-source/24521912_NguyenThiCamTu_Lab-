export const ROOMS = Object.freeze([
  Object.freeze({
    id: 'community-appeal-hub',
    name: 'Community Appeal Hub',
    description: '#JusticeForHimassTanVuu',
  }),

  Object.freeze({
    id: 'hen-ho-nhung-khong-yeu',
    name: 'Hen Ho Nhung Khong Yeu',
    description: 'Khiem & Huong Giang',
  }),
]);

export const ROOM_IDS = Object.freeze(
  ROOMS.map((room) => room.id),
);

export function isValidRoomId(roomId) {
  return (
    typeof roomId === 'string' &&
    ROOM_IDS.includes(roomId)
  );
}