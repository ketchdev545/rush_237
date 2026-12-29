import { Room } from "./game/room.mjs";
export default class Party {
  game = new Room();
  onMessage(message, sender) {
    this.game.message(sender, message);
  }
  onClose(sender) {
    this.game.leave(sender.id);
  }
}
