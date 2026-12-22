export function useMutation<Args extends unknown[], Result>(
  mutation: (...args: Args) => Promise<Result>,
  messages: { success: string, error: string | ((error: unknown) => string | Promise<string>) }
) {
  const toast = useToast()
  const loading = ref(false)

  async function execute(...args: Args) {
    if (loading.value) {
      return
    }

    loading.value = true
    try {
      const result = await mutation(...args)
      toast.add({ title: messages.success, color: 'success' })
      return result
    } catch (error) {
      const title = typeof messages.error === 'function' ? await messages.error(error) : messages.error
      toast.add({ title, description: error instanceof Error ? error.message : undefined, color: 'error' })
    } finally {
      loading.value = false
    }
  }

  return { execute, loading }
}
