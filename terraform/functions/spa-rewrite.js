// 画面の中の移動（/w/1/c/2 など）を index.html にする。拡張子のあるパスはそのまま
function handler(event) {
  var request = event.request;
  var last = request.uri.substring(request.uri.lastIndexOf('/') + 1);
  if (last.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
