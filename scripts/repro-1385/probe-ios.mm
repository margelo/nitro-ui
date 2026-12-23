#import "DebuggerSocket.h"
#import <UIKit/UIKit.h>
#include <atomic>
#include <iostream>
#include <thread>

namespace margelo::nitro::dev::debugger {
void registerIntegrations() {}
}

static std::atomic<int> attempts = 0;

@interface NitroUIDebuggerSocket (Testing)
- (void)scheduleRetry;
@end

@interface CountingSocket : NitroUIDebuggerSocket
@end

@implementation CountingSocket
- (void)open {
  attempts++;
}
@end

int main() {
  @autoreleasepool {
    auto* core = &margelo::nitro::dev::debugger::Core::shared();
    CountingSocket* socket = [[CountingSocket alloc] initWithCore:core];
    [socket scheduleRetry];
    [NSNotificationCenter.defaultCenter postNotificationName:UIApplicationDidEnterBackgroundNotification object:nil];
    std::this_thread::sleep_for(std::chrono::milliseconds(2600));
    int count = attempts.load();
    std::cout << "Opens while backgrounded (expected 0): " << count << "\n";
    return count != 0;
  }
}
