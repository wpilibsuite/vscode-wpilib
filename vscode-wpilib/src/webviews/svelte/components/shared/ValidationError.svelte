<script lang="ts">
  type Props = {
    id: string;
    message: string | null;
  };

  let { id, message }: Props = $props();
</script>

<div
  {id}
  class="project-error-text"
  aria-live="assertive"
  aria-hidden={message === null}
  style:display={message === null ? 'none' : 'block'}
>
  {message}
</div>
