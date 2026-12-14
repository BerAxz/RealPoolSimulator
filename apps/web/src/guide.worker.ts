import { predict, type Query } from "@rps/prediction";
self.onmessage = ({ data }: MessageEvent<Query>) => {
  try {
    self.postMessage(predict(data));
  } catch {
    self.postMessage({ revision: data.revision, paths: [] });
  }
};
