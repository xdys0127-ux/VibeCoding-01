#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <AppKit/AppKit.h>
int main(int argc, const char *argv[]) {
  @autoreleasepool {
    if (argc < 3) return 1;
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:@(argv[1])] options:nil];
    double duration = CMTimeGetSeconds(asset.duration);
    AVAssetImageGenerator *generator = [[AVAssetImageGenerator alloc] initWithAsset:asset];
    generator.appliesPreferredTrackTransform = YES;
    generator.maximumSize = CGSizeMake(1400, 1000);
    generator.requestedTimeToleranceBefore = kCMTimeZero;
    generator.requestedTimeToleranceAfter = kCMTimeZero;
    NSString *output = @(argv[2]);
    [[NSFileManager defaultManager] createDirectoryAtPath:output withIntermediateDirectories:YES attributes:nil error:nil];
    printf("Duration: %.2fs\n", duration);
    int count = argc > 3 ? argc - 3 : 10;
    for (int i = 0; i < count; i++) {
      double second = argc > 3 ? atof(argv[i + 3]) : duration * i / 10;
      NSError *error = nil;
      CGImageRef image = [generator copyCGImageAtTime:CMTimeMakeWithSeconds(second, 600) actualTime:nil error:&error];
      if (!image) { NSLog(@"%@", error); return 2; }
      NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithCGImage:image];
      NSString *name = argc > 3 ? [NSString stringWithFormat:@"frame-%05.2f.png", second] : [NSString stringWithFormat:@"reference-%02d.png", i];
      [[bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:[output stringByAppendingPathComponent:name] atomically:YES];
      CGImageRelease(image);
      printf("%s: %.2fs\n", name.UTF8String, second);
    }
  }
  return 0;
}
