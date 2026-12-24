public final class BoxedULong {
  public static void main(String[] args) throws ReflectiveOperationException {
    Class<?> type = Class.forName("kotlin.ULong");
    var constructor = type.getDeclaredConstructor(long.class);
    constructor.setAccessible(true);
    Object boxed = constructor.newInstance(7L);
    Object value = type.getDeclaredMethod("unbox-impl").invoke(boxed);
    if (!Long.valueOf(7L).equals(value)) throw new AssertionError(value);
  }
}
