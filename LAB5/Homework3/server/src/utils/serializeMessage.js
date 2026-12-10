export function serializeMessage(message) {
  return {
    _id: String(message._id),
    roomId: message.roomId,
    senderUid: message.senderUid,
    senderName: message.senderName,
    text: message.text,

    createdAt: new Date(
      message.createdAt,
    ).toISOString(),

    updatedAt: new Date(
      message.updatedAt,
    ).toISOString(),
  };
}