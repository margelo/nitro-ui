#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef struct TestNode Node;
typedef struct TestNode* TestNodeRef;
typedef const struct TestNode* TestNodeConstRef;
typedef struct TestConfig* TestConfigRef;
typedef TestNodeRef NodeAlias;
typedef int32_t ScalarAlias;

#define TEST_ENUM(name, ...) typedef enum name { __VA_ARGS__ } name
TEST_ENUM(TestDirection, TestNegative = -2, TestNext, TestForward = 1 << 3);
typedef enum TestWide { TestTooLarge = 0xffffffffu } TestWide;

TestNodeRef test_new(void);
Node* test_new_via_typedef(void);
void test_free(TestNodeRef node);
void test_set_width(NodeAlias node, float width);
float test_get_width(TestNodeConstRef node);
void test_set_enabled(TestNodeRef node, bool enabled);
bool test_get_enabled(TestNodeConstRef node);
void test_set_direction(TestNodeRef node, TestDirection direction);
TestDirection test_get_direction(TestNodeConstRef node);
size_t test_count(TestNodeConstRef node);
ScalarAlias test_scalar(ScalarAlias value);
TestConfigRef test_config(void);

#ifdef TEST_FEATURE
double test_feature(double value);
#endif

typedef struct TestValue { float width; float height; } TestValue;
typedef struct { int value; } AnonymousValue;
typedef void (*TestCallback)(TestNodeRef node);
TestValue test_struct(void);
AnonymousValue* test_anonymous_pointer(void);
void test_callback(TestCallback callback);
void test_buffer(const char* data, size_t length);
void test_variadic(int count, ...);
int test_unprototyped();
void test_wide(TestWide value);
long double test_long_double(long double value);
